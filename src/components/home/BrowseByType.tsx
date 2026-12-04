import Image from "next/image";
import Link from "next/link";
import { card, press, sectionTitle } from "@/components/ui";
import { countLabel } from "@/lib/stock/format";
import type { Photo } from "@/lib/stock/types";

export type TypeTile = { key: string; href: string; label: string; count: number; noun?: string; photo?: Photo };

// "Browse by type": a tile per kind of vehicle we have, each with a car of that type on its plinth and how many there are, opening the
// stock filtered to it. The commercial body types first (Vans, Pickups), then the body types of the used stock. Three across on a phone,
// small, so six take two short rows (#305).
export function BrowseByType({ tiles }: { tiles: TypeTile[] }) {
  if (tiles.length === 0) return null;
  return (
    <section aria-labelledby="browse-by-type" className="flex flex-col gap-4">
      <h2 id="browse-by-type" className={sectionTitle}>Browse by type</h2>
      <ul className="grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
        {tiles.map((t) => (
          <li key={t.key}>
            <Link href={t.href} className={`${card} flex h-full flex-col overflow-hidden hover:shadow-lift ${press}`}>
              <span className="block aspect-photo overflow-hidden bg-photo-bg">
                {t.photo && (
                  <Image src={t.photo.src} width={320} height={240} alt="" loading="lazy" className="size-full object-cover" />
                )}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5 p-2 [overflow-wrap:anywhere] sm:p-3">
                <span className="text-meta font-medium sm:text-body">{t.label}</span>
                <span className="text-meta text-text-2">{countLabel(t.count, t.noun)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
