"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { showToast } from "@/components/toast";
import { ChevronDownIcon, SwapIcon } from "@/components/stock/icons";
import { clearCompare, MAX_COMPARE, restoreCompare, toggleCompare, useCompareIds } from "@/lib/compare/store";
import { press } from "@/components/ui";
import { COMPARE_CLEARED } from "@/lib/copy";

// A pill at the bottom of every page once a car is picked for comparison. Not on /compare itself. The layout places it.
// It folds down to a small round button, so it never has to sit over a form or the footer. Held for the visit, not across reloads.
// On a phone it is only ever a small "Compare (2)" pill, so it takes no more of the screen than a button; Clear is on /compare.
export function CompareBar() {
  const ids = useCompareIds();
  const path = usePathname();
  const [small, setSmall] = useState(false);
  // Set by Hide and Show only, so the button swapped in takes focus then and never on a later mount (the bar is null on /compare).
  const moved = useRef(false);
  const take = (el: HTMLButtonElement | null) => {
    if (el && moved.current) {
      moved.current = false;
      el.focus();
    }
  };
  const fold = (to: boolean) => {
    moved.current = true;
    setSmall(to);
  };
  const carId = /^\/used-cars\/[a-z0-9-]+-(\d{1,12})$/.exec(path)?.[1];
  if (ids.length === 0 && small) setSmall(false); // a new list opens full
  if (ids.length === 0 || path === "/compare") return null;
  // On a car page the car in view joins the list, so Compare opens it with that car in it.
  const addThis = () => {
    if (carId && !ids.includes(carId) && ids.length < MAX_COMPARE) toggleCompare(carId);
  };
  // Below 640px only; the bar below is hidden there, so one or the other shows.
  const pill = (
    <div data-compare-bar role="region" aria-label="Compare cars" className="pointer-events-auto origin-right self-end transition-[opacity,scale] duration-200 ease-out starting:scale-95 starting:opacity-0 motion-reduce:starting:scale-100 sm:hidden">
      <Link href="/compare" onClick={addThis} className={`flex h-11 items-center gap-1.5 rounded-full border border-hairline bg-card px-4 text-meta font-semibold shadow-lift ${press}`}>
        <SwapIcon className="size-5" />
        Compare ({ids.length})
      </Link>
    </div>
  );
  if (small) {
    return (
      <>
        {pill}
        <div data-compare-bar role="region" aria-label="Compare cars" className="pointer-events-auto origin-right max-sm:hidden self-end transition-[opacity,scale] duration-200 ease-out starting:scale-95 starting:opacity-0 motion-reduce:starting:scale-100">
          <button
            type="button"
            ref={take}
            aria-label={`Show compare, ${ids.length} of ${MAX_COMPARE}`}
            onClick={() => fold(false)}
            className={`flex h-11 items-center gap-1.5 rounded-full border border-hairline bg-card px-3 text-meta font-semibold shadow-lift ${press}`}
          >
            <SwapIcon className="size-5" />
            {ids.length}
          </button>
        </div>
      </>
    );
  }
  return (
    <>
      {pill}
      <div data-compare-bar role="region" aria-label="Compare cars" className="pointer-events-auto flex max-sm:hidden max-w-full flex-wrap items-center justify-end gap-x-3 rounded-control border border-hairline bg-card py-1 pl-4 pr-1 shadow-lift transition-[opacity,translate] duration-200 starting:translate-y-2 starting:opacity-0 motion-reduce:starting:translate-y-0">
        {/* With large text the buttons outgrow a phone (their sizes are in rem): they wrap under the count, never off the screen. */}
        <p className="min-w-0 grow text-meta font-semibold">
          {ids.length} of {MAX_COMPARE} to compare
        </p>
        <button
          type="button"
          onClick={() => {
            clearCompare();
            showToast(COMPARE_CLEARED, () => restoreCompare(ids));
          }}
          className="min-h-11 shrink-0 whitespace-nowrap rounded-control px-2 text-meta font-semibold underline"
        >
          Clear
        </button>
        <Link
          href="/compare"
          onClick={addThis}
          className={`inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-control bg-accent px-5 text-meta font-semibold text-on-accent ${press}`}
        >
          Compare
        </Link>
        <button type="button" ref={take} aria-label="Hide" onClick={() => fold(true)} className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-control">
          <ChevronDownIcon className="size-5" />
        </button>
      </div>
    </>
  );
}
