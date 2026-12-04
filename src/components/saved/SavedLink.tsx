"use client";

import Link from "next/link";
import { HeartIcon } from "@/components/stock/icons";
import { useSavedIds } from "@/lib/saved/store";

// The count slot is always there at a fixed width, empty on the server, so the number arriving after hydration moves nothing.
export function SavedLink() {
  const n = useSavedIds().length;
  return (
    <Link href="/saved" aria-label={n ? `Saved cars, ${n}` : "Saved cars"} className="relative flex h-11 w-11 items-center justify-center gap-1 max-lg:shrink-0 sm:w-auto">
      <HeartIcon />
      {/* The word where the phone header has room for it (640px to 1024px); from 1024px the header links fill the row. */}
      <span aria-hidden="true" className="hidden text-meta font-semibold sm:inline lg:hidden">
        Saved
      </span>
      {/* A badge on the heart below 640px, so the heart sits centred in its box like the menu button; a plain number beside it from there. */}
      <span aria-hidden="true" className="absolute right-0 top-1 whitespace-nowrap text-meta font-semibold tabular-nums sm:static sm:w-5">
        {n > 0 && <span className="rounded-full bg-accent px-1 text-micro leading-4 text-on-accent transition-opacity duration-150 ease-out starting:opacity-0 sm:bg-transparent sm:px-0 sm:text-meta sm:text-inherit">{n > 99 ? "99+" : n}</span>}
      </span>
    </Link>
  );
}
