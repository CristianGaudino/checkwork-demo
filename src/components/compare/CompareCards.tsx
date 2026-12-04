"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { PhotoCarousel } from "@/components/stock/PhotoCarousel";
import { SoldBadge } from "@/components/stock/SoldBadge";
import { SkeletonCards } from "@/components/stock/SkeletonCards";
import { EmptyCars, StockError } from "@/components/stock/StockError";
import { CloseIcon, PlusIcon } from "@/components/stock/icons";
import { useCarsByIds } from "@/components/stock/useCarsByIds";
import { showToast } from "@/components/toast";
import { card, glass, secondaryButton } from "@/components/ui";
import { MAX_COMPARE, clearCompare, removeCompare, restoreCompare, useCompareIds } from "@/lib/compare/store";
import { rank } from "@/lib/compare/rank";
import type { Mark } from "@/lib/compare/rank";
import { financeMonthlyEur, payableEur, priceInfo } from "@/lib/stock/price";
import { carTitle, featureLabel, fmtEur, specRows, carHref } from "@/lib/stock/format";
import { PRICING } from "@/lib/stock/pricing.config";
import { FINANCE, PRODUCT_LABELS } from "@/lib/finance/finance.config";
import { Mileage } from "@/components/Mileage";
import { UnitToggle } from "@/components/UnitToggle";
import { knownKm } from "@/lib/stock/markers";
import { isSold, onRequest } from "@/lib/stock/types";
import type { Car } from "@/lib/stock/types";
import { COMPARE_CLEARED } from "@/lib/copy";

const never = () => () => {};
// Side by side at every width: on a phone two columns, with a third reached by scrolling sideways; three columns from md. Each card is
// four rows (photo, title, figures, equipment) of a shared grid, so a title that wraps pushes the figures of every card down.
const GRID = "grid auto-cols-[calc((100%-1rem)/2)] grid-flow-col gap-x-4 md:gap-y-4 *:row-span-4 max-md:-mx-4 max-md:snap-x max-md:snap-mandatory max-md:scroll-px-4 max-md:overflow-x-auto max-md:px-4 max-md:*:snap-start md:grid-flow-row md:grid-cols-3";
// The names over the columns on a phone, held under the sticky header (3.5rem) while the figures scroll by.
const STRIP = "sticky top-14 z-20 -mx-4 mb-2 flex h-10 items-center gap-4 overflow-hidden bg-surface/90 px-4 backdrop-blur-xl reduce-transparency:bg-surface md:hidden";

// What the cards compare. `better` is which end is good news for a buyer; with none (the engine) the marks are only higher and lower.
type Row = { label: string; number?: (c: Car) => number | undefined; text: (c: Car) => React.ReactNode | undefined; better?: "low" | "high" };
const spec = (label: string) => (c: Car) => specRows(c).find((r) => r.label === label)?.value;
export const ROWS: Row[] = [
  { label: "Price", number: (c) => (isSold(c) || onRequest(c) ? undefined : payableEur(c)), text: (c) => {
      const p = priceInfo(c);
      // Ranked on what the buyer pays, so an ex. VAT price shows that figure too.
      return p.incVat ? <span className="flex flex-col items-end">{p.headline}<span className="text-meta font-normal text-text-2">{p.incVat}</span></span> : p.headline;
    }, better: "low" },
  // The car page's own estimate (the calculator's defaults), its row named hire purchase as the car page says, with the lender's wording under the cards.
  // With no figure, a word on why: a deposit is on it, the price is on request, or the price is outside what the lender covers.
  { label: PRODUCT_LABELS.hp, number: financeMonthlyEur, text: (c) => {
      const m = financeMonthlyEur(c);
      if (m !== undefined) return `${fmtEur(m)} ${PRICING.labels.perMonth}`;
      if (isSold(c)) return undefined;
      return <span className="font-normal text-text-2">{c.reserved ? "Reserved" : onRequest(c) ? "Ask us" : "Not offered"}</span>;
    }, better: "low" },
  { label: "Year", number: (c) => c.year, text: (c) => String(c.year), better: "high" },
  { label: "Mileage", number: knownKm, text: (c) => { const km = knownKm(c); return km === undefined ? undefined : <Mileage km={km} />; }, better: "low" },
  { label: "Fuel", text: spec("Fuel") },
  { label: "Transmission", text: spec("Transmission") },
  { label: "Engine", number: (c) => c.engineLitres, text: spec("Engine") },
  { label: "Body type", text: spec("Body type") },
  // "2027-07" as 202707, so a later NCT ranks higher. Only a month the spec rows accept.
  { label: "NCT expires", number: (c) => (spec("NCT expires")(c) ? Number(c.nctExpiry!.replace("-", "")) : undefined), text: spec("NCT expires"), better: "high" },
  { label: "Equipment", number: (c) => c.features?.length, text: (c) => (c.features?.length ? `${c.features.length} items` : undefined), better: "high" },
];

// A symbol and a colour, nothing to read: up for the higher, down for the lower, a dash for the one between (three cars). The word is
// there for screen readers, and the colour is only ever a second sign.
function Marker({ mark, better, of }: { mark: Mark; better?: "low" | "high"; of: number }) {
  if (!mark) return null;
  const word = mark === "mid" ? "Middle" : `${mark === "low" ? "Low" : "High"}${of > 2 ? "est" : "er"}`;
  const tone = !better || mark === "mid" ? "bg-hairline text-text-2" : mark === better ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad";
  return (
    <span className={`inline-flex size-6 items-center justify-center rounded-full text-meta font-semibold ${tone}`}>
      <span aria-hidden="true">{mark === "low" ? "▼" : mark === "high" ? "▲" : "-"}</span>
      <span className="sr-only">{word}</span>
    </span>
  );
}

// km or miles, only once there is a mileage to show it on.
export function CompareUnitToggle() {
  return useCompareIds().length > 0 ? <UnitToggle className="self-start" /> : null;
}

const Empty = () => <EmptyCars title="Nothing to compare yet" text="Open a car and tap Compare. You can compare up to three." />;

// The empty place next to the cars picked so far: the whole card is the way to add the next one.
function Placeholder() {
  return (
    <Link
      href="/used-cars"
      data-testid="compare-placeholder"
      className="flex min-h-80 flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed border-hairline p-6 text-center transition-colors hover:border-text hover:bg-card"
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-card">
        <PlusIcon className="size-6" />
      </span>
      <span className="text-body font-semibold">Add a car</span>
    </Link>
  );
}

const LEGEND = "▲ Higher, ▼ lower. Green is the better figure, red the weaker.";

// The ids live in this browser, so the cars come from /api/saved-cars. The list is read once on arrival; removing a car here drops
// its card straight away and does not fetch again.
export function CompareCards() {
  const live = useCompareIds();
  // False on the server and during hydration, when the list still reads as the server's empty one.
  const read = useSyncExternalStore(never, () => true, () => false);
  const [ids, setIds] = useState<string[] | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  if (read && ids === null) setIds(live); // adjusting state during render, not an effect
  const { loaded, retry } = useCarsByIds(ids, removeCompare, true);

  if (ids?.length === 0 || (ids && live.length === 0)) return <Empty />;
  if (loaded === "error") return <StockError retry={retry} />;
  if (!loaded) {
    return (
      <div aria-hidden>
        {/* The count row and, for two cars or more, the legend line held empty, so the cards start where the loaded ones will. Before
            hydration the list is unknown (it is in this browser's storage), so the legend is held then too: comparing is two cars or more. */}
        <div className="mb-4 h-11" />
        {(!ids || ids.length > 1) && <p className="invisible mb-4 text-meta">{LEGEND}</p>}
        <div className="mb-2 h-10 md:hidden" />
        <div className={GRID}>
          {/* A compare card's frame, the make and name, then a row per figure and one for Show equipment, so the page keeps its shape. */}
          <SkeletonCards count={Math.min(ids?.length ?? 1, MAX_COMPARE)} boxed figures={ROWS.length + 1} />
        </div>
      </div>
    );
  }
  const cars = live.flatMap((id) => loaded.cars.filter((c) => c.id === id));
  if (cars.length === 0) return <Empty />;

  const ranks = ROWS.map((row) => (row.number ? rank(cars.map(row.number)) : []));

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4">
        <p className="text-meta text-text-2">
          {cars.length} of {MAX_COMPARE} cars
        </p>
        <button
          type="button"
          onClick={() => {
            clearCompare();
            showToast(COMPARE_CLEARED, () => restoreCompare(live));
          }}
          className={`h-11 px-4 text-meta ${secondaryButton}`}
        >
          Clear all
        </button>
      </div>
      {cars.length > 1 && <p className="mb-4 text-meta text-text-2">{LEGEND}</p>}
      {loaded.gone > 0 && <p className="mb-4 text-meta text-text-2">A car you picked is no longer for sale, so it was removed.</p>}
      {/* Only for the eye: each card below carries its own name. It follows the cards when they scroll sideways. */}
      <div ref={strip} data-compare-names aria-hidden className={STRIP}>
        {cars.map((car) => (
          <p key={car.id} className="w-[calc((100%-1rem)/2)] shrink-0 truncate text-meta font-semibold">
            {car.model}
          </p>
        ))}
        {cars.length < MAX_COMPARE && <span className="w-[calc((100%-1rem)/2)] shrink-0" />}
      </div>
      <div className={GRID} onScroll={(e) => strip.current?.scrollTo({ left: e.currentTarget.scrollLeft })}>
        {cars.map((car, ci) => (
          <article key={car.id} data-testid="compare-card" aria-label={carTitle(car)} className={`group relative grid grid-rows-subgrid overflow-hidden ${card}`}>
            <div className="relative aspect-photo bg-photo-bg">
              {/* The same swipeable photos as a stock card, so cars compare by look as well as by figures. */}
              <PhotoCarousel photos={car.photos} href={carHref(car.slug)} label={carTitle(car)} priority={false} />
              {(isSold(car) || car.reserved) && <SoldBadge hidden={isSold(car)} reserved={!isSold(car)} className="pointer-events-none absolute left-4 top-4 z-20" />}
              <button
                type="button"
                aria-label={`Remove ${carTitle(car)}`}
                onClick={() => {
                  removeCompare([car.id]);
                  showToast(`Removed ${car.make} ${car.model}`, () => restoreCompare([car.id]));
                }}
                className={`absolute right-2 top-2 z-20 flex size-11 items-center justify-center ${glass}`}
              >
                <CloseIcon className="size-5" />
              </button>
            </div>
            <div className="flex flex-col gap-0.5 p-4 pb-2">
              <p className="text-meta text-text-2">{car.make}</p>
              {/* Two lines in a phone's narrow column, always, so the cards and their placeholders keep one shape. */}
              <h2 className="text-body font-semibold max-md:line-clamp-2 max-md:min-h-[2lh]">
                <Link href={carHref(car.slug)} className="hover:underline">
                  {[car.model, car.variant].filter(Boolean).join(" ")}
                </Link>
              </h2>
            </div>
            <dl className="flex flex-col divide-y divide-hairline px-4 pb-2">
              {ROWS.map((row, ri) => (
                // In a phone's narrow column the label sits over its figure in every row, with the mark at the right of the label, so a
                // figure never wraps and the rows of the cards line up.
                <div key={row.label} className="relative flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3 max-md:flex-col max-md:items-start">
                  <dt className="text-meta text-text-2 max-md:pr-8">{row.label}</dt>
                  <dd className="flex flex-wrap items-center justify-end gap-2 text-right max-md:justify-start max-md:text-left">
                    <span className="text-body font-semibold tabular-nums">{row.text(car) ?? "-"}</span>
                    {ranks[ri][ci] && (
                      <span className="flex max-md:absolute max-md:right-0 max-md:top-3">
                        <Marker mark={ranks[ri][ci]} better={row.better} of={cars.length} />
                      </span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            {/* The list itself, folded away so the figures stay side by side on a phone. Native <details>: works without JavaScript. */}
            {car.features?.length ? (
              <details className="group border-t border-hairline px-4">
                <summary className="flex min-h-11 cursor-pointer list-none items-center text-meta font-semibold [&::-webkit-details-marker]:hidden">
                  <span className="group-open:hidden">Show equipment</span>
                  <span className="hidden group-open:inline">Hide equipment</span>
                </summary>
                <ul className="flex flex-col gap-1 pb-4 text-meta">
                  {car.features.map((f, i) => <li key={i}>{featureLabel(f)}</li>)}
                </ul>
              </details>
            ) : <div />}
          </article>
        ))}
        {cars.length < MAX_COMPARE && <Placeholder />}
      </div>
      {cars.some((c) => financeMonthlyEur(c) !== undefined) && <p className="mt-6 max-w-measure text-meta text-text-2">{FINANCE.notice}</p>}
    </>
  );
}
