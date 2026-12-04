import type { Metadata } from "next";
import { FeatureCard, FeatureSection } from "@/components/Feature";
import { LeadPageForm } from "@/components/leads/LeadPageForm";
import { PhoneIcon } from "@/components/stock/icons";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { accentButton, card, pageMain, secondaryButton, subTitle } from "@/components/ui";
import { MESSAGE_SENT } from "@/lib/leads/constants";
import { DEALER_LOCATION, DEALER_PHONE, DEALER_TEL, SERVICES, SITE_NAME } from "@/lib/site";
import { PageHeading, PagePhoto } from "@/components/PageHeading";

export const metadata: Metadata = { title: "Service", description: `Servicing, repairs and tyres at ${SITE_NAME} in ${DEALER_LOCATION}. Book your car in online or by phone.` };

// PLACEHOLDER copy: the dealer confirms what is offered (DEALER_FACTS_CONFIRMED). What is offered lives in SERVICES in site.ts.
const WHY = [
  { title: "Straight answers", text: "We tell you what your car needs now and what can wait." },
  { title: "Agreed before we start", text: "You know what the work involves and what it will cost before we begin." },
  { title: "Booked in properly", text: "Call or message us and we find a time that suits you." },
];

// Booking is the page's job (#297): its button leads, and the form is open under the title, the full width, in one card.
export default function ServicePage() {
  return (
    <main className={pageMain}>
      <PageHeading
        title="Service"
        intro="Keep your car running well. Book a service online, or call us."
        picture={<PagePhoto src="/brand/service.webp" width={1200} height={900} position="object-[50%_25%]" />}
        actions={
          <>
            <a href="#book" className={`flex items-center justify-center ${accentButton}`}>
              Book a service
            </a>
            <a href={`tel:${DEALER_TEL}`} className={`flex h-12 items-center justify-center gap-2 px-6 ${secondaryButton}`}>
              <PhoneIcon className="size-5" />
              Call {DEALER_PHONE}
            </a>
            <WhatsAppButton />
          </>
        }
      />

      <section id="book" className="mt-12 flex scroll-mt-24 flex-col gap-4">
        <h2 className={subTitle}>Book a service</h2>
        {/* min(…, 5vw): the padding does not grow with large text on a phone, so the form keeps its width. */}
        <div data-wells className={`${card} p-[min(1rem,5vw)] sm:p-6`}>
          <LeadPageForm form="service" submitLabel="Send message" success={MESSAGE_SENT} />
        </div>
      </section>

      <section className="mt-12 flex flex-col gap-4">
        <h2 className={subTitle}>What we do</h2>
        <ul className="grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-8">
          {SERVICES.map((s) => (
            <li key={s.name} className="flex flex-col gap-3 border-t border-hairline pt-4">
              <span className="flex flex-col gap-1">
                <span className="text-body font-semibold">{s.name}</span>
                <span className="text-meta text-text-2">{s.blurb}</span>
              </span>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-body">
                {s.types.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-12">
        <FeatureSection title="How we work">
          {WHY.map((f) => (
            <FeatureCard key={f.title} {...f} />
          ))}
        </FeatureSection>
      </div>
    </main>
  );
}
