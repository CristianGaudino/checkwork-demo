"use client";

import { MAKE_OPTIONS } from "@/lib/leads/makes";
import { LIMITS, SOURCING_BODIES } from "@/lib/leads/constants";
import { tidyKm } from "@/lib/reg";
import { ContactFields, Field, tidyOnBlur } from "./Field";
import type { FieldBinding, FormStep } from "./LeadForm";

// Find a car is two short steps: the car, then who to tell. What is typed is checked with the server's own rules (LeadForm runs validate.ts
// for the step's fields).
export const SOURCING_STEPS: FormStep[] = [
  { title: "The car", fields: ["make", "model", "bodyType", "budgetMax"] },
  { title: "Your details", fields: ["name", "phone", "email", "message", "consent"] },
];

const BODY_OPTIONS = [{ value: "", label: "Any type" }, ...SOURCING_BODIES.map((b) => ({ value: b, label: b }))];

// Every step stays in the form (hidden, not removed) so the send reads all of it; only the current one shows.
export function SourcingFields({ bind, step }: { bind(name: string): FieldBinding; step: number }) {
  const budget = bind("budgetMax");
  return (
    <>
      <div hidden={step !== 0} className="flex flex-col gap-4">
        <p className="text-body text-text-2">Add at least one of make, model or type of car.</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field {...bind("make")} label="Make" options={MAKE_OPTIONS} />
          <Field {...bind("model")} label="Model" maxLength={60} enterKeyHint="next" />
          <Field {...bind("bodyType")} label="Type" options={BODY_OPTIONS} />
        </div>
        <div className="sm:max-w-[calc((100%-2rem)/3)]">
          <Field {...budget} onBlur={tidyOnBlur(budget, tidyKm)} label="Top budget" optional prefix="€" inputMode="numeric" autoComplete="off" maxLength={10} enterKeyHint="next" />
        </div>
      </div>

      <div hidden={step !== 1} className="enter flex flex-col gap-4">
        <ContactFields bind={bind} />
        <Field {...bind("message")} label="Anything else?" optional multiline maxLength={LIMITS.message} placeholder="Year, fuel, gearbox, colour, mileage" />
      </div>
    </>
  );
}
