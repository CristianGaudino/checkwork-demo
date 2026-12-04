import { card, pageMain } from "@/components/ui";
import { PageHeading } from "@/components/PageHeading";

// The frame for the form pages: what the page is for, how it works in one short line, then the form in a card. The line is short so the
// form still starts on the first screen, on a phone and on a laptop.
export function LeadPage({ title, intro, how, actions, picture, bare = false, children }: { title: string; intro: React.ReactNode; how?: string; actions?: React.ReactNode; picture?: React.ReactNode; bare?: boolean; children: React.ReactNode }) {
  return (
    <main className={`${pageMain} flex flex-col`}>
      <PageHeading title={title} intro={intro} actions={actions} picture={picture} />
      {how && <p className="mt-4 max-w-measure text-pretty text-meta text-text-2">{how}</p>}
      {bare ? <div className="mt-6 w-full">{children}</div> : <div data-wells className={`mt-6 w-full ${card} p-5 sm:p-6`}>{children}</div>}
    </main>
  );
}
