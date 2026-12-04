"use client";

import Form from "next/form";
import Link from "next/link";
import { useId, useState } from "react";
import { Combobox } from "@/components/Combobox";
import { PriceRange } from "@/components/PriceRange";
import { SearchIcon } from "@/components/stock/icons";
import { accentButton, card, textLink } from "@/components/ui";
import { showLabel } from "@/lib/stock/format";

type Option = { slug: string; label: string };
// The cars in stock, only what the search filters on (`price` 0 is price on request), so the button can say how many it will show.
type SearchCar = { make: string; model: string; body?: string; price: number };
type Props = { makes: Option[]; bodies: Option[]; models: { makeSlug: string; slug: string; label: string }[]; cars?: SearchCar[] };

// A GET form (next/form: a client navigation, still a plain GET without scripts): /used-cars reads make, model, body, priceMin and priceMax from the URL (BRW-03). The drop-downs need scripts to pick from;
// without them it still goes to the stock, with nothing chosen.
// Under it, a plain link to Find a car for a car we do not have (#305). On a phone body type is left out (the stock page has it) to keep the box short.
export function HomeSearch({ makes, bodies, models, cars }: Props) {
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [body, setBody] = useState("");
  // With no make chosen a model name shared by two makes (Fiat 500, Abarth 500) is one choice: the filter is by model slug.
  const shownModels = make ? models.filter((m) => m.makeSlug === make) : [...new Map(models.map((m) => [m.slug, m])).values()];
  const [price, setPrice] = useState<{ min?: number; max?: number }>({});
  // The same rules as the list: a model counts under the chosen make, and a budget leaves out price on request.
  const budget = price.min !== undefined || price.max !== undefined;
  const count = cars?.filter(
    (c) => (!make || c.make === make) && (!model || c.model === model) && (!body || c.body === body) && (!budget || (c.price > 0 && c.price >= (price.min ?? 0) && c.price <= (price.max ?? Infinity))),
  ).length;

  return (
    <div className={`${card} shadow-lift`}>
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
        <Link href="/find-a-car" className={`col-span-2 max-[359px]:col-span-1 sm:col-span-3 justify-self-center -mt-1 text-meta text-text-2 hover:text-text ${textLink}`}>
          Can&apos;t see it? We&apos;ll find it for you.
        </Link>
      </Form>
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
