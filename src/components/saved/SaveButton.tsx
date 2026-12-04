"use client";

import { useState } from "react";
import { HeartIcon } from "@/components/stock/icons";
import { currentToast, showToast } from "@/components/toast";
import { restoreSaved, toggleSaved, useSavedIds } from "@/lib/saved/store";
import { glass, press } from "@/components/ui";
import { count } from "@/lib/count-client";
import { PAGE } from "@/lib/nav";

const looks = {
  // Over a photo: a frosted scrim circle, solid ink when the buyer asks for less transparency.
  card: `absolute right-2 top-2 z-20 ${glass}`,
  page: "rounded-full text-text hover:bg-card",
};

// The label never changes; aria-pressed carries the state.
export function SaveButton({ id, label, variant }: { id: string; label: string; variant: "card" | "page" }) {
  const ids = useSavedIds();
  const saved = ids.includes(id);
  // What the heart says itself (null: this tap removed it, or no tap yet). A save says nothing here when its toast says it.
  const [said, setSaid] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        aria-pressed={saved}
        aria-label={label}
        onClick={(e) => {
          // A sibling of the card's links, but stop anything above it from treating the tap as a card tap.
          e.preventDefault();
          e.stopPropagation();
          const result = toggleSaved(id);
          // A save's toast has the way to the list, a removal's the Undo. A save never replaces a toast that still offers Undo.
          const toasted = result === "saved" && !currentToast()?.undo;
          if (result === "saved") count("saved");
          if (toasted) showToast("Saved", undefined, { href: PAGE.saved.href, label: "See saved cars" });
          if (result === "removed") showToast("Removed from saved", () => restoreSaved([id]));
          setSaid(result === "saved" ? (toasted ? "" : "Saved") : result === "removed" ? null : "Your saved list is full. Remove a car to save another.");
        }}
        className={`inline-flex size-11 items-center justify-center ${press} ${looks[variant]}`}
      >
        {/* A pop when this tap saved it; not when the saved list loads, and not on a removal. */}
        <HeartIcon filled={saved} className={saved && said !== null ? "heart-pop" : undefined} />
      </button>
      <span aria-live="polite" className="sr-only">
        {said}
      </span>
    </>
  );
}
