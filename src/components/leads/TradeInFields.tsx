"use client";

import { useState } from "react";
import { LIMITS, PHOTO_MIN_COUNT, PHOTO_MIN_ERROR, PHOTO_SLOTS } from "@/lib/leads/constants";
import { CHOICES, nctOptions } from "@/lib/leads/contact-topics";
import { Choice, ContactFields, Field, tidyOnBlur } from "./Field";
import { tidyKm, tidyReg } from "@/lib/reg";
import type { FieldBinding, FormStep, PhotoBinding } from "./LeadForm";
import { PhotoPicker } from "./PhotoPicker";
import { ChevronDownIcon } from "@/components/stock/icons";

// The condition's optional extras, folded under "More details (optional)" so the step stays short (#317).
const MORE = ["serviceHistory", "nctDue", "owners", "keys"];

// The trade-in is four short steps. What is typed is checked with the server's own rules (LeadForm runs validate.ts for the step's fields);
// the photos are the one thing the rules cannot see in the typed values, so their count is checked here, with the server's number.
// The same four for both doors: the car of ours it is against is an optional field on the last step (#306).
export const TRADE_IN_STEPS: FormStep[] = [
  { title: "Your car", fields: ["reg", "mileage", "mileageUnit", "make", "model", "year"] },
  { title: "Condition", fields: ["condition", "message", ...MORE] },
  { title: "Photos", fields: ["photos"], check: ({ photos }) => (photos < PHOTO_MIN_COUNT ? { photos: [PHOTO_MIN_ERROR] } : undefined) },
  { title: "Your details", fields: ["carId", "name", "phone", "email", "consent"] },
];

export type TradeMode = "sell" | "trade";
// The cars a valuation can be against: in stock, newest first, as [id, name]. "Not chosen yet" keeps it optional.
const carOptions = (cars: [string, string][]) => [{ value: "", label: "Not chosen yet" }, ...cars.map(([value, label]) => ({ value, label }))];

const UNITS = [
  { value: "km", label: "km" },
  { value: "miles", label: "miles" },
];

// Every step stays in the form (hidden, not removed) so the send reads all of it; only the current one shows.
export function TradeInFields({ bind, photos, step, mode = "sell", cars = [] }: { bind(name: string): FieldBinding; photos: PhotoBinding; step: number; mode?: TradeMode; cars?: [string, string][] }) {
  const unit = bind("mileageUnit");
  // The extras open by themselves when one has a value (a restored draft) or an error (the server's), so nothing filled or wrong is hidden.
  // Set as the open attribute in the same render, so a field the form focuses for its error is already showing. Fields in a closed
  // <details> stay in the form, so they still send.
  const [moreOpen, setMoreOpen] = useState(false);
  const mustShow = MORE.some((f) => bind(f).value || bind(f).error);
  return (
    <>
      <input type="hidden" name="intent" value={mode} />
      <div hidden={step !== 0} className="flex flex-col gap-4">
        <p className="text-body text-text-2">Start with the registration and the mileage. The rest helps us value it but you can leave it out.</p>
        <Field
          {...bind("reg")}
          onBlur={tidyOnBlur(bind("reg"), tidyReg)}
          label="Registration"
          required
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={12}
          placeholder="191-KY-1234"
          enterKeyHint="next"
        />
        {/* km or miles beside the box, as a segmented control lined up with the box under its label. Miles are stored as km (schema.ts). */}
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <Field {...bind("mileage")} onBlur={tidyOnBlur(bind("mileage"), tidyKm)} label="Mileage" required inputMode="numeric" maxLength={9} enterKeyHint="next" />
          </div>
          <div role="radiogroup" aria-label="Mileage in" className="mt-[calc(var(--text-meta)*1.4+0.25rem)] flex h-12 shrink-0 rounded-control border border-control bg-card p-0.5">
            {UNITS.map((u) => (
              <label key={u.value} className="flex cursor-pointer">
                <input type="radio" name={unit.name} value={u.value} checked={(unit.value || "km") === u.value} onChange={() => unit.onChange(u.value)} className="peer sr-only" />
                <span className="flex items-center rounded-[calc(var(--radius-control)-2px)] px-3 text-meta text-text-2 peer-checked:bg-accent peer-checked:font-medium peer-checked:text-on-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-text">
                  {u.label}
                </span>
              </label>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field {...bind("make")} label="Make" optional maxLength={60} enterKeyHint="next" />
          <Field {...bind("model")} label="Model" optional maxLength={60} enterKeyHint="next" />
          <Field {...bind("year")} label="Year" optional inputMode="numeric" maxLength={4} enterKeyHint="next" />
        </div>
      </div>

      <div hidden={step !== 1} className="enter flex flex-col gap-4">
        <Choice bind={bind("condition")} label="Overall condition" options={CHOICES.condition} />
        <Field {...bind("message")} label="Any damage or faults?" optional multiline maxLength={LIMITS.message} placeholder="Dents, scratches, warning lights, anything that needs fixing" />
        <details open={moreOpen || mustShow} onToggle={(e) => setMoreOpen(e.currentTarget.open)} className="group border-t border-hairline">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 pt-1 text-body font-semibold [&::-webkit-details-marker]:hidden">
            More details (optional)
            <ChevronDownIcon className="size-5 shrink-0 text-text-2 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <div className="flex flex-col gap-4 pt-2">
            <Choice bind={bind("serviceHistory")} label="Service history" options={CHOICES.serviceHistory} />
            {/* A list, not a month input: desktop Firefox and Safari have none. "Choose" sends nothing, as an untapped question does. */}
            <Field {...bind("nctDue")} label="When is the NCT due?" options={[{ value: "", label: "Choose" }, ...nctOptions()]} />
            <Choice bind={bind("owners")} label="Number of owners" options={CHOICES.owners} />
            <Choice bind={bind("keys")} label="How many keys?" options={CHOICES.keys} />
          </div>
        </details>
      </div>

      <div hidden={step !== 2} className="enter flex flex-col gap-4">
        <p className="text-body text-text-2">
          Add at least {PHOTO_MIN_COUNT} photos. More is better: every angle, and every mark or dent, even a small one. Choose a slot to add its photo.
        </p>
        <PhotoPicker {...photos} slots={PHOTO_SLOTS} min={PHOTO_MIN_COUNT} />
      </div>

      <div hidden={step !== 3} className="enter flex flex-col gap-4">
        <p className="text-body text-text-2">We&apos;ll contact you with a valuation. It&apos;s an estimate until we&apos;ve seen the car.</p>
        {mode === "trade" && <Field {...bind("carId")} label="The car you want" optional options={carOptions(cars)} />}
        {/* Selling outright: the one place we say a trade-in can pay more, with the same optional car. Picking one makes it a trade-in. */}
        {mode === "sell" && cars.length > 0 && (
          <div className="flex flex-col gap-3 rounded-control border border-hairline bg-surface p-4">
            <p className="text-body">
              <span className="font-medium">Changing car too?</span> If you buy from us we can usually give you more for yours than a straight sale.
            </p>
            <Field {...bind("carId")} label="Trade in against" optional options={carOptions(cars)} />
          </div>
        )}
        <ContactFields bind={bind} />
      </div>
    </>
  );
}
