"use client";

import Form from "next/form";
import Link from "next/link";
import { useId, useState } from "react";
import { Combobox } from "@/components/Combobox";
import { PriceRange } from "@/components/PriceRange";
import { ArrowRightIcon, SearchIcon } from "@/components/stock/icons";
import { accentButton, card } from "@/components/ui";
import { showLabel } from "@/lib/stock/format";

type Option = { slug: string; label: string };
// The cars in stock, only what the search filters on (`price` 0 is price on request), so the button can say how many it will show.
type SearchCar = { make: string; model: string; body?: string; price: number };
type Props = { makes: Option[]; bodies: Option[]; models: { makeSlug: string; slug: string; label: string }[]; cars?: SearchCar[] };

const tab = "relative inline-flex min-h-11 flex-1 items-center justify-center px-4 sm:flex-none sm:justify-start text-body font-semibold transition-colors";
const bar = "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-accent";

// A GET form (next/form: a client navigation, still a plain GET without scripts): /used-cars reads make, model, body, priceMin and priceMax from the URL (BRW-03). The drop-downs need scripts to pick from;
// without them it still goes to the stock, with nothing chosen.
// The mockup's "Find me a car" tab sits beside it. Search sets the height of the box; the Find panel lies over it, so switching tabs
// never moves the page. The Find panel stays one column at every width: from lg the box is only half the page. On a phone body type is left out (the stock page has it) to keep the box short.
export function HomeSearch({ makes, bodies, models, cars }: Props) {
  const [tabName, setTab] = useState<"search" | "find">("search");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [body, setBody] = useState("");
  const id = useId();
  // With no make chosen a model name shared by two makes (Fiat 500, Abarth 500) is one choice: the filter is by model slug.
  const shownModels = make ? models.filter((m) => m.makeSlug === make) : [...new Map(models.map((m) => [m.slug, m])).values()];
  const [price, setPrice] = useState<{ min?: number; max?: number }>({});
  // The same rules as the list: a model counts under the chosen make, and a budget leaves out price on request.
  const budget = price.min !== undefined || price.max !== undefined;
  const count = cars?.filter(
    (c) => (!make || c.make === make) && (!model || c.model === model) && (!body || c.body === body) && (!budget || (c.price > 0 && c.price >= (price.min ?? 0) && c.price <= (price.max ?? Infinity))),
  ).length;
  // `invisible`, not `hidden`: the search form stays in the flow (so it still sets the height), but is not seen, read or focusable.
  const panel = (t: "search" | "find") => `transition-[opacity,visibility] duration-200 ${tabName === t ? "" : "invisible opacity-0"}`;

  return (
    <div className={`${card} shadow-lift`}>
      <div role="tablist" aria-label="How to find a car" className="flex flex-wrap border-b border-hairline sm:px-2">
        {(["search", "find"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`${id}-tab-${t}`}
            aria-selected={tabName === t}
            aria-controls={`${id}-panel-${t}`}
            onClick={() => setTab(t)}
            className={`${tab} ${tabName === t ? `text-text ${bar}` : "text-text-2 hover:text-text"}`}
          >
            {t === "search" ? "Search" : "Find me a car"}
          </button>
        ))}
      </div>
      <div className="relative">
        <div role="tabpanel" id={`${id}-panel-search`} aria-labelledby={`${id}-tab-search`} className={panel("search")}>
          <Form action="/used-cars" className="grid grid-cols-2 gap-x-3 max-[359px]:grid-cols-1 gap-y-3 p-4 sm:grid-cols-3 sm:gap-4">
            <Select name="make" label="Make" any="Any" value={make} onChange={(v) => { setMake(v); setModel(""); }} options={makes.map((m) => [m.slug, m.label])} />
            <Select key={make} name="model" label="Model" any="Any" value={model} onChange={setModel} options={shownModels.map((m) => [m.slug, m.label])} />
            <Select name="body" label="Body type" any="Any" className="hidden sm:flex" value={body} onChange={setBody} options={bodies.map((b) => [b.slug, b.label])} />
            <div className="col-span-2 min-w-0 max-[359px]:col-span-1 sm:col-span-3">
              <PriceRange label="Price" min={price.min} max={price.max} onCommit={(min, max) => setPrice({ min, max })} />
              {price.min !== undefined && <input type="hidden" name="priceMin" value={price.min} />}
              {price.max !== undefined && <input type="hidden" name="priceMax" value={price.max} />}
            </div>
            <button type="submit" disabled={count === 0} className={`col-span-2 max-[359px]:col-span-1 flex items-center justify-center gap-2 tabular-nums sm:col-span-3 ${accentButton} disabled:bg-hairline disabled:text-text-2`}>
              <SearchIcon className="size-5" />
              {count === undefined ? "Search cars" : showLabel(count)}
            </button>
          </Form>
        </div>
        <div
          role="tabpanel"
          id={`${id}-panel-find`}
          aria-labelledby={`${id}-tab-find`}
          className={`${panel("find")} absolute inset-0 flex flex-col justify-center gap-4 p-4 sm:items-start lg:p-6`}
        >
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-heading font-semibold">Can&apos;t see the car you want?</p>
            <p className="text-body text-text-2">Tell us what you&apos;re looking for and we&apos;ll look for it.</p>
          </div>
          <Link href="/find-a-car" className={`inline-flex items-center justify-center gap-2 ${accentButton}`}>
            Find it for me
            <ArrowRightIcon className="size-5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

// A labelled drop-down (the site's own, typeable once the list is long). Controlled only when a value is passed.
function Select({
  name,
  label,
  any,
  options,
  value,
  onChange,
  className = "flex",
}: {
  name: string;
  label: string;
  any: string;
  options: [string, string][];
  value?: string;
  onChange?(v: string): void;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={`${className} min-w-0 flex-col gap-1`}>
      <label htmlFor={id} className="text-meta font-semibold">
        {label}
      </label>
      <Combobox id={id} name={name} tone="surface" className="pl-3" options={[{ value: "", label: any }, ...options.map(([v, l]) => ({ value: v, label: l, ...(name === "make" ? { logo: v } : {}) }))]} {...(onChange ? { value, onChange } : {})} />
    </div>
  );
}
