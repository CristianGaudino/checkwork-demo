import type { Metadata } from "next";
import { DEALER_LOCATION, SITE_NAME } from "@/lib/site";
import { LeadPage } from "@/components/leads/LeadPage";
import { LeadPageForm } from "@/components/leads/LeadPageForm";
import { sourcingPrefill } from "@/lib/leads/sourcing-prefill";

export const metadata: Metadata = { title: "Find a car", description: `Can't see the car you want? Tell us what you're looking for and we'll look for it. ${SITE_NAME}, ${DEALER_LOCATION}.` };

// A make page sends ?make=audi, a search with no cars its make, model, type and budget: the form starts with them (sourcing-prefill.ts).
export default async function FindACarPage({ searchParams }: PageProps<"/find-a-car">) {
  const prefill = sourcingPrefill(await searchParams);
  return (
    <LeadPage
      title="Find a car"
      intro="Can't see the car you want in stock? Tell us what you're looking for and we'll look for it."
      how="Tell us what you want, we look for it, and we get in touch if we find a match. No obligation."
    >
      <LeadPageForm form="sourcing" prefill={prefill} submitLabel="Find it for me" success={{ heading: "Thanks, we'll look for it.", body: "We'll get in touch if we find a match." }} />
    </LeadPage>
  );
}
