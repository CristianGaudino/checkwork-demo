import { pageWidth, press } from "@/components/ui";
import Link from "next/link";
import { HeaderLinks } from "@/components/HeaderLinks";
import { Logo } from "@/components/Logo";
import { MobileMenu } from "@/components/MobileMenu";
import { PhoneLink } from "@/components/PhoneLink";
import { SavedLink } from "@/components/saved/SavedLink";
import { MENU_GROUPS, MENU_PRIMARY, PAGE } from "@/lib/nav";
import { DEALER_PHONE, SITE_NAME } from "@/lib/site";
import { PhoneIcon } from "@/components/stock/icons";

// Sticks to the top on a phone, where the menu button is the way round the site; from 1024px it scrolls away with the page (D-12).
// On a phone: the menu on the left, the logo in the middle, call and saved cars on the right. The side columns may be narrower than what
// they hold, which then spills into the gap, so the logo stays centred; the logo steps down when the row is narrow (in rem, so large text
// counts). From 1024px: the logo, then the links and the heart.
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-hairline/60 bg-surface/75 text-text backdrop-blur-xl reduce-transparency:bg-surface reduce-transparency:backdrop-blur-none lg:static">
      <div className={`${pageWidth} @container grid h-14 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 lg:flex lg:h-16`}>
        <div className="flex justify-start lg:hidden">
          <MobileMenu home={PAGE.home} primary={MENU_PRIMARY} groups={MENU_GROUPS} />
        </div>
        <Link href="/" aria-label={SITE_NAME} className="flex h-11 shrink-0 items-center lg:order-first">
          <Logo className="h-7 w-auto @max-[20rem]:h-5 @max-[12rem]:h-3 sm:h-8 xl:h-9" eager />
        </Link>
        <nav aria-label="Main" className="flex items-center justify-end max-sm:-mr-2 lg:ml-auto lg:gap-4 xl:gap-6">
          <HeaderLinks />
          {/* From 1280px: at 1024px the links already fill the row. */}
          <PhoneLink className="hidden min-h-11 items-center whitespace-nowrap text-meta font-semibold hover:text-text-2 xl:inline-flex" />
          {/* Below 1024px: a call button beside the heart, one tap from any page. Not from 1024px, where the links fill the row (#280) and a
              desktop cannot tap to call, and not when large text leaves no room for it beside a centred logo (the menu has Call us). */}
          <PhoneLink className={`hidden size-11 shrink-0 items-center justify-center rounded-control max-lg:@min-[17.25rem]:flex ${press}`}>
            <PhoneIcon />
            <span className="sr-only">Call {DEALER_PHONE}</span>
          </PhoneLink>
          <SavedLink />
        </nav>
      </div>
    </header>
  );
}
