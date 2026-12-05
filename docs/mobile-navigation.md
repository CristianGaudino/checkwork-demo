# Mobile navigation and polish: spec

Owner feedback, 2026-11-11. One branch, `feat/mobile-nav-polish`. Designed at 360px first, then up, in light and dark (design contract,
section 7). The rules in `docs/dashboard-polish.md` (the public site's) still hold: quiet chrome, one accent, Sora at 400 to 600, 4px grid, line icons.

## Research, in short
- Keep the main menu to five to seven items, ordered by what visitors come for, the same on every page. Dealers who list every page in the
  menu cause choice paralysis ([Spidersnet](https://spidersnet.co.uk/blog/user-friendly-navigation-tips-for-car-websites/),
  [Dealer Spike](https://www.dealerspike.com/blog/does-your-website-navigation-drive-shoppers-toward-a-purchase-64524/),
  [Digital Dealer](https://digitaldealer.com/news/website-optimization-101-navigation-best-practices/91635/)).
- On a phone, keep the main categories (for us, the stock) at the top level of the menu: nesting them makes people give up on the menu.
  Everything else can sit one level down ([Baymard](https://www.baymard.com/mcommerce-usability/benchmark/mobile-page-types/navigation-menu)).
- Vendor and trade guidance, not controlled studies. Direction, not proof.

## 1. Menu (public site)
- **Desktop header, six links:** Used cars, Commercial, Finance, Sell or trade in, Service, Contact, then the heart. Makes and
  About leave the header: Makes is on the home page, in every stock filter and in the menu; About is in the menu and the footer.
- **Phone menu** (changed 2026-12-04, #295): the same top links as the desktop header, as big rows: Used cars, Commercials, Finance,
  Sell or trade in, Service, Contact. Then two groups that fold open, closed by default, except the one holding the page you are on.
  Then Call us and WhatsApp side by side. Every page is still one or two taps away (`src/lib/nav.test.ts` checks none is missed).
  - Buying: Makes, Find a car, Test drive, Trade in your car, Warranty, Compare cars, Saved cars.
  - Dealership: Questions, About us. Reviews are a section of the home page (`/reviews` redirects to `/#reviews`, #307).
- **Phone header:** the menu on the left, the logo centred, then a call button and the heart on the right. From 640px the heart has the
  word "Saved" beside it. The call button is left out when large text leaves no room for it beside a centred logo (Call us is in the
  menu), and from 1024px, where the header links fill the row (#280). Saving a car shows a "Saved" toast with a link to the list.

## 2. Footer
- Groups: Cars (Used, Commercial, Makes), Buying (Find a car, Test drive, Finance, Warranty, Compare cars, Saved cars), Selling (Sell
  your car, Trade in your car), Dealership (Service, Questions, About us, Contact), then Privacy and Terms in the bottom line, and
  the dealer's company details once its facts are confirmed. The footer keeps its own groups (`FOOTER_GROUPS`), not the menu's.
- **Phone:** each group folds (closed), one row each, so the footer is about half its height. The address, phone and social icons stay open.
- **From 1024px:** the groups are open columns, as now.

## 3. Demo bar and the dashboard
The demo bar and the dealer dashboard are gone from this repo (#243). The dashboard's phone and desktop layouts are in checkwork-dash.

## 4. Home: browse by make
- **Two rows that scroll sideways together**, at every width, by swipe or trackpad. The makes alternate between the rows (first,
  third, fifth on the top; second, fourth on the bottom), so the busiest makes lead both. Both rows start at the left edge; the pills' own
  widths stagger them (owner, 2026-11-11: no forced indent).
- Arrows under them on a desktop only (from 1024px, with a mouse), and only when the rows are wider than the screen.
- The rows fade at the edges. All makes stays above, on the right.

## 5. The pass after
Screenshots at 360, 390 and 1280px, light and dark, of every public page, looking for what the owner named:
misalignment, uneven spacing, controls that do not line up, text that wraps badly. Fixes go in the same branch, listed in the PR.

### Fixed in the pass
- The gearbox icon on the car page was the same sun as Settings: now a gear-stick pattern.
- Home: the finance band's two buttons are full width on a phone, like the hero's.
- Stock list: Filters is a box the same height as the sort select beside it.
- Car page: Compare and Price alert sit side by side, like Call us and WhatsApp.
- Makes page: long make names wrap instead of being cut off.
- The dev-only data switch moved to the top of the screen.

### Noted, not changed
- The featured stock on the home page is a long column of cards on a phone.

## Checks
Lint, typecheck, unit tests, the migration check and the full E2E suite on a production build, the ponytail audit of the branch, and
screenshots at 360, 390 and 1280px.
