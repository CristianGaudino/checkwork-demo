import { card, pageMain, subTitle } from "@/components/ui";
import { PageHeading } from "@/components/PageHeading";

// The frame for the form pages: what the page is for, how it works in one short line, then the form in a card. The line is short so the
// form still starts on the first screen, on a phone and on a laptop. `notes`: what a buyer must know before they come (a licence, that an
// offer is an estimate), after the form so it never pushes the form down.
export function LeadPage({ title, intro, how, notes, actions, picture, bare = false, children }: { title: string; intro: React.ReactNode; how?: string; notes?: string[]; actions?: React.ReactNode; picture?: React.ReactNode; bare?: boolean; children: React.ReactNode }) {
  return (
    <main className={`${pageMain} flex flex-col`}>
      <PageHeading title={title} intro={intro} actions={actions} picture={picture} />
      {how && <p className="mt-4 max-w-measure text-pretty text-meta text-text-2">{how}</p>}
      {bare ? <div className="mt-6 w-full">{children}</div> : <div data-wells className={`mt-6 w-full ${card} p-5 sm:p-6`}>{children}</div>}
      {notes && (
        <section aria-labelledby="good-to-know" className="mt-8 max-w-measure">
          <h2 id="good-to-know" className={`${subTitle} mb-2`}>Good to know</h2>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-body text-text-2">
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
