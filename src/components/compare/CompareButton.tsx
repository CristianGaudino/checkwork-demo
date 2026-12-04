"use client";

import { useState } from "react";
import { CheckIcon, SwapIcon } from "@/components/stock/icons";
import { showToast } from "@/components/toast";
import { count } from "@/lib/count-client";
import { glass, press } from "@/components/ui";
import { restoreCompare, toggleCompare, useCompareIds } from "@/lib/compare/store";

// On the car page a quiet text action; on a stock card (`card`) an icon beside the heart, so a car can be added from the list.
// The label never changes; aria-pressed carries the state, as with the heart.
export function CompareButton({ id, label, card }: { id: string; label: string; card?: boolean }) {
  const ids = useCompareIds();
  const on = ids.includes(id);
  const [said, setSaid] = useState("");
  return (
    <>
      <button
        type="button"
        aria-pressed={on}
        aria-label={label}
        onClick={(e) => {
          e.preventDefault(); // as the heart: never a card tap
          e.stopPropagation();
          const result = toggleCompare(id);
          if (result === "added") count("compare");
          if (result === "removed") showToast("Removed from compare", () => restoreCompare([id]));
          // The toast is announced itself, so the live region below only says a car went in.
          if (result === "full") showToast("You can compare up to three cars. Remove one to add another.");
          setSaid(result === "added" ? "Added to compare" : "");
        }}
        className={card ? `absolute right-14 top-2 z-20 inline-flex size-11 items-center justify-center ${press} ${glass}` : "inline-flex min-h-11 items-center gap-2 text-meta font-medium text-text"}
      >
        {/* A tick shows the car is in the list. */}
        {on ? <CheckIcon className={card ? "size-5" : "size-4"} /> : <SwapIcon className={card ? "size-5" : "size-4"} />}
        {!card && "Compare"}
      </button>
      <span aria-live="polite" className="sr-only">
        {said}
      </span>
    </>
  );
}
