import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { SITE_NAME } from "../src/lib/site";
import { choose } from "./combo";
import { unfold } from "./open";

type Demo = { slug: string; soldAt?: string };
const cars: Demo[] = JSON.parse(readFileSync(join(process.cwd(), "src/lib/stock/demo-cars.json"), "utf8"));
const live = cars.find((c) => !c.soldAt)!;

// The header links from 1024px (seven at most with the vehicle sections: docs/mobile-navigation.md), then the phone menu, then the footer.
const HEADER = [
  ["Finance", "/finance"],
  ["Sell or trade in", "/sell-your-car"],
  ["Service", "/service"],
  ["Contact", "/contact"],
] as const;
const SECTIONS = [["Used cars", "/used-cars"], ["Commercials", "/commercial"]] as const;
// Every page in the phone menu: the stock and the header's links first, then the groups that fold (Buying, Dealership).
const MENU = [
  ...SECTIONS,
  ["Makes", "/makes"],
  ["Find a car", "/find-a-car"],
  ["Compare cars", "/compare"],
  ["Saved cars", "/saved"],
  ["Test drive", "/test-drive"],
  ["Finance", "/finance"],
  ["Warranty", "/warranty"],
  ["Sell or trade in", "/sell-your-car"],
  ["Trade in your car", "/trade-in"],
  ["Service", "/service"],
  ["Reviews", "/reviews"],
  ["Questions", "/faq"],
  ["About us", "/about"],
  ["Contact", "/contact"],
] as const;
const FOOTER = [
  ["Used cars", "/used-cars"],
  ["Finance", "/finance"],
  ["Trade in your car", "/trade-in"],
  ["Sell your car", "/sell-your-car"],
  ["Find a car", "/find-a-car"],
  ["Makes", "/makes"],
  ["Compare cars", "/compare"],
  ["Saved cars", "/saved"],
  ["Test drive", "/test-drive"],
  ["Service", "/service"],
  ["Warranty", "/warranty"],
  ["About us", "/about"],
  ["Contact", "/contact"],
  ["Privacy policy", "/privacy"],
  ["Terms of use", "/terms"],
  ["Opening hours and directions", "/contact"],
] as const;
const PAGES = ["/", "/used-cars", `/used-cars/${live.slug}`, "/finance", "/trade-in", "/find-a-car", "/service", "/warranty", "/contact", "/about", "/terms", "/privacy"];

test("from 1024px the header has Used, Commercials and four links, and no Enquire button or Stock menu", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const banner = page.getByRole("banner");
  for (const [name, href] of [...SECTIONS, ...HEADER]) await expect(banner.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
  for (const name of ["Makes", "About"]) await expect(banner.getByRole("link", { name, exact: true })).toHaveCount(0); // one level down
  await expect(banner.getByRole("link", { name: "Enquire" })).toHaveCount(0);
  await expect(banner.getByRole("button", { name: "Stock" })).toHaveCount(0);
  await expect(banner.getByRole("navigation", { name: "Vehicle type" })).toHaveCount(0);
  await expect(banner.getByRole("link", { name: /^Call / })).toBeHidden(); // the number shows instead; below 1024px it is an icon
});

test("a van marks Commercials in the header, not Used Cars", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const banner = page.getByRole("banner");
  await page.goto("/commercial");
  await expect(banner.getByRole("link", { name: "Commercials", exact: true })).toHaveAttribute("aria-current", "page");
  await page.locator("article").filter({ hasText: "Vito" }).getByRole("link").first().click();
  await expect(page.getByTestId("buy-box")).toBeVisible();
  await expect(banner.getByRole("link", { name: "Commercials", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(banner.getByRole("link", { name: "Used cars", exact: true })).not.toHaveAttribute("aria-current", "page");
});

test("the current section has a red bar and aria-current", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/finance");
  await expect(page.getByRole("banner").getByRole("link", { name: "Finance", exact: true })).toHaveAttribute("aria-current", "page");
});

test("at 320px the header holds the menu button, and the footer reaches every page", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  const banner = page.getByRole("banner");
  await expect(banner.getByRole("button", { name: "Menu" })).toBeVisible();
  for (const [name] of HEADER) await expect(banner.getByRole("link", { name, exact: true })).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const footer = await unfold(page.getByRole("contentinfo")); // each group folds on a phone
  // The hours link is for wider screens; Contact is in the footer on a phone.
  for (const [name, href] of FOOTER.filter(([n]) => n !== "Opening hours and directions")) await expect(footer.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
  await expect(footer.getByRole("link", { name: "+353 1 906 0045" })).toHaveAttribute("href", "tel:+35319060045");
  await expect(footer.getByText(`© ${SITE_NAME}`)).toBeVisible();
});

test("the footer has no social icons while the dealer has no pages, and a Powered by Checkwork link that opens checkwork.ie", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("list", { name: "Social media" })).toHaveCount(0); // SOCIAL_LINKS is empty for the made-up dealer
  const credit = footer.getByRole("link", { name: /^Powered by/ });
  await expect(credit).toHaveAttribute("href", "https://www.checkwork.ie");
  await expect(credit).toContainText("Powered by");
  await expect(credit.getByRole("img", { name: "Checkwork" })).toBeVisible();
});

test("on a phone the header is the menu on the left, the logo in the middle and call and the heart on the right, level with each other; Used Cars is in the menu", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/");
  const banner = page.getByRole("banner");
  await expect(banner.getByRole("link", { name: "Used cars" })).toBeHidden();
  const callLink = banner.getByRole("link", { name: "Call +353 1 906 0045" });
  await expect(callLink).toHaveAttribute("href", "tel:+35319060045");
  const [menu, logo, call, heart] = await Promise.all([banner.getByRole("button", { name: "Menu" }), banner.getByRole("link", { name: SITE_NAME }), callLink, banner.getByRole("link", { name: /^Saved cars/ })].map((l) => l.boundingBox()));
  const mid = (b: { y: number; height: number } | null) => b!.y + b!.height / 2;
  expect(mid(menu)).toBeCloseTo(mid(heart), 0);
  expect(mid(call)).toBeCloseTo(mid(heart), 0);
  expect(mid(logo)).toBeCloseTo(mid(menu), 0);
  expect(call!.width).toBeGreaterThanOrEqual(44);
  expect(call!.height).toBeGreaterThanOrEqual(44);
  expect(menu!.x).toBeLessThan(logo!.x);
  expect(logo!.x + logo!.width).toBeLessThanOrEqual(call!.x);
  expect(call!.x).toBeLessThan(heart!.x);
  expect(Math.abs(logo!.x + logo!.width / 2 - 180)).toBeLessThan(2); // the logo is centred on a 360px phone
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test.describe("the mobile menu", () => {
  const open = async (page: import("@playwright/test").Page) => {
    await page.goto("/");
    await page.getByRole("banner").getByRole("button", { name: "Menu" }).click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    await expect(menu).toBeVisible();
    return unfold(menu); // the groups fold: open them all
  };

  test("opens with every page and a Call now button, in 44px or taller targets", async ({ page }) => {
    const menu = await open(page);
    await expect(menu).toBeVisible();
    for (const [name, href] of MENU) {
      const link = menu.getByRole("link", { name, exact: true });
      await expect(link).toHaveAttribute("href", href);
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await expect(menu.getByRole("link", { name: "Call us" })).toHaveAttribute("href", "tel:+35319060045");
    await expect(menu.getByRole("link", { name: /^WhatsApp/ })).toHaveAttribute("href", "https://wa.me/35319060045");
  });

  test("the stock and the desktop header's links are at the top, and the groups fold, open only where the page you are on is", async ({ page }) => {
    await page.goto("/makes");
    await page.getByRole("banner").getByRole("button", { name: "Menu" }).click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    for (const [name] of [...SECTIONS, ...HEADER]) await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
    await expect(menu.locator("details[open] > summary")).toHaveText(["Buying"]); // Makes is in Buying
    await expect(menu.getByRole("link", { name: "Questions" })).toBeHidden();
    await menu.getByText("Dealership", { exact: true }).click();
    await expect(menu.getByRole("link", { name: "Questions" })).toBeVisible();
  });

  test("Home is in the menu on every page except Home", async ({ page }) => {
    let menu = await open(page);
    await expect(menu.getByRole("link", { name: "Home", exact: true })).toHaveCount(0);
    await page.goto("/finance");
    await page.getByRole("banner").getByRole("button", { name: "Menu" }).click();
    menu = page.getByRole("dialog", { name: "Menu" });
    await menu.getByRole("link", { name: "Home", exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("a link takes you there and closes the menu; Escape and Close menu close it and return focus", async ({ page }) => {
    let menu = await open(page);
    await menu.getByRole("link", { name: "Finance", exact: true }).click();
    await expect(page).toHaveURL(/\/finance$/);
    await expect(menu).toBeHidden();

    menu = await open(page);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    const button = page.getByRole("banner").getByRole("button", { name: "Menu" });
    await expect(button).toBeFocused();

    await button.click();
    await menu.getByRole("button", { name: "Close menu" }).click();
    await expect(menu).toBeHidden();
  });

  test("the button is gone from 1024px and an open menu closes when the screen widens", async ({ page }) => {
    const menu = await open(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(menu).toBeHidden();
    await expect(page.getByRole("banner").getByRole("button", { name: "Menu" })).toBeHidden();
  });
});

test("every footer route answers 200", async ({ request }) => {
  for (const href of new Set(FOOTER.map(([, h]) => h))) expect((await request.get(href)).status(), href).toBe(200);
});

for (const path of PAGES) {
  test(`${path}: one header, main, footer and h1, no dead links, fits 320px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(path);
    await expect(page.getByRole("banner")).toHaveCount(1);
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("contentinfo")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    expect(await page.locator('a[href="#"], a[href=""]').count()).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
}

test("a slow page shows the bar along the top until it lands", async ({ page }) => {
  const bar = page.locator(".nav-progress");
  await page.goto("/used-cars");
  const card = page.locator("main a[href^='/used-cars/']:visible").filter({ has: page.locator("img") }).first();
  const href = (await card.getAttribute("href"))!;
  await page.route((url) => url.pathname === href, async (r) => {
    await new Promise((ok) => setTimeout(ok, 1500));
    await r.continue();
  });
  await card.click();
  await expect(bar).toHaveAttribute("data-phase", "loading");
  await expect(bar).toHaveCSS("opacity", "1");
  await page.waitForURL(`**${href}`);
  await expect(bar).toHaveAttribute("data-phase", "idle");
});

// The two search forms are next/form: a client navigation, so the page is not reloaded (the marker survives) and the bar runs.
const hydrated = (page: import("@playwright/test").Page) => page.waitForFunction(() => Object.keys(document.querySelector("main")!).some((k) => k.startsWith("__reactFiber")));
// Every phase the bar goes through, so a quick page (a prefetched one) cannot slip between two looks.
const phases = (page: import("@playwright/test").Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __phases: string[] };
    w.__phases = [];
    const bar = document.querySelector(".nav-progress")!;
    new MutationObserver(() => w.__phases.push(bar.getAttribute("data-phase")!)).observe(bar, { attributes: true });
  });
const seen = (page: import("@playwright/test").Page) => page.evaluate(() => (window as unknown as { __phases: string[] }).__phases);
const slow = (page: import("@playwright/test").Page, path: string) =>
  page.route((url) => url.pathname === path, async (r) => {
    await new Promise((ok) => setTimeout(ok, 1500));
    await r.continue();
  });

test("the home search moves to the stock without a reload, with the bar along the top", async ({ page }) => {
  const bar = page.locator(".nav-progress");
  await page.goto("/");
  await hydrated(page);
  await page.evaluate(() => ((window as unknown as { __marker: number }).__marker = 1));
  await slow(page, "/used-cars");
  await phases(page);
  await choose(page.getByLabel("Make", { exact: true }), 1); // the first make after Any
  await page.getByRole("button", { name: /^Show \d+ cars?$/ }).click();
  await page.waitForURL(/\/used-cars\?/);
  expect(await seen(page)).toContain("loading");
  expect(new URL(page.url()).searchParams.get("make")).toBeTruthy();
  expect(await page.evaluate(() => (window as unknown as { __marker?: number }).__marker)).toBe(1);
  await expect(bar).toHaveAttribute("data-phase", "idle");
});

test("the test drive search moves without a reload, with the bar along the top", async ({ page }) => {
  const bar = page.locator(".nav-progress");
  await page.goto("/test-drive");
  await hydrated(page);
  await page.evaluate(() => ((window as unknown as { __marker: number }).__marker = 1));
  await slow(page, "/test-drive");
  await phases(page);
  const search = page.getByRole("search").getByRole("searchbox");
  await search.fill(live.slug.split("-")[0]);
  await search.press("Enter");
  await page.waitForURL(/\/test-drive\?q=/);
  expect(await seen(page)).toContain("loading");
  expect(await page.evaluate(() => (window as unknown as { __marker?: number }).__marker)).toBe(1);
  await expect(bar).toHaveAttribute("data-phase", "idle");
});

test("the search forms still send a plain GET without scripts", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/test-drive");
  const search = page.getByRole("search").getByRole("searchbox");
  await search.fill(live.slug.split("-")[0]);
  await search.press("Enter");
  await page.waitForURL(/\/test-drive\?q=/);
  await page.goto("/");
  await page.getByRole("button", { name: /^Show \d+ cars?$/ }).click();
  await page.waitForURL(/\/used-cars\?/);
  await context.close();
});

test("a lead form never starts the bar", async ({ page }) => {
  await page.goto("/contact");
  await hydrated(page);
  await page.evaluate(() => {
    document.querySelector("form[method='post']")!.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(200); // time for a wrong start to render
  await expect(page.locator(".nav-progress")).toHaveAttribute("data-phase", "idle");
  expect(new URL(page.url()).pathname).toBe("/contact");
});
