"use client";

import { card } from "@/components/ui";
import { useMediaQuery } from "@/components/useMediaQuery";

// The map shows at once (the owner's choice). The box is sized from first paint, so nothing shifts when Google's frame arrives.
// `media`: Google's frame is only put in the page while this matches (the home page: from 640px, so a phone never fetches it, #305).
export function MapBox({ embedUrl, title, media }: { embedUrl: string; title: string; media?: string }) {
  const show = useMediaQuery(media ?? "all", !media);
  return (
    <div className={`aspect-photo overflow-hidden ${card} contrast-more:border-text`}>
      {show && <iframe src={embedUrl} title={title} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="size-full border-0" />}
    </div>
  );
}
