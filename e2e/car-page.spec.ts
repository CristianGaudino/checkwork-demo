import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { SOLD_VISIBLE_DAYS } from "../src/lib/stock/types";
import { SITE_URL } from "../src/lib/site";

type Demo = { slug: string; make: string; makeSlug: string; year: number; soldAt?: string; description?: string; co2GKm?: number; motorTaxEur?: number };
const cars: Demo[] = JSON.parse(readFileSync(join(process.cwd(), "src/lib/stock/demo-cars.json"), "utf8"));
const soldInPeriod = cars.find((c) => c.soldAt && Date.parse(c.soldAt) + SOLD_VISIBLE_DAYS * 86_400_000 > Date.now());
const longText = cars.find((c) => !c.soldAt && (c.description?.length ?? 0) > 700); // over the 700 characters CarSections clamps at
const SKIP = "No demo car is inside the sold window: run npm run stock:redate to refresh the demo dates";

const buyBox = (page: Page) => page.getByTestId("buy-box");

async function firstCarHref(page: Page) {
  await page.goto("/used-cars");
  return (await page.locator("article h2 a").first().getAttribute("href"))!;
}

test.describe("a car for sale", () => {
  test("a long description shows its first lines and opens with Read more", async ({ page }) => {
    test.skip(!longText, "No in-stock demo car has a description over 700 characters");
    await page.goto(`/used-cars/${longText!.slug}`);
    const more = page.getByText("Read more");
    await expect(more).toBeVisible();
    await expect(page.getByText("Show less")).toBeHidden();
    await more.click();
    await expect(page.getByText("Show less")).toBeVisible();
  });

  test("shows the title, price, key facts and Call Us at once on a phone", async ({ page }) => {
    await page.goto(await firstCarHref(page));
    const box = buyBox(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // The closed lead dialog in the buy box also shows the price, so take the visible one.
    const price = box.getByText(/^€[\d,]+$/).filter({ visible: true });
    await expect(price).toBeVisible();

    const call = box.getByRole("link", { name: /^Call us/ });
    await expect(call).toHaveAttribute("href", "tel:+35319060045");
    await expect(box.getByRole("link", { name: /^WhatsApp/ })).toHaveAttribute("href", /^https:\/\/wa\.me\/35319060045\?text=/);
    await expect(box.getByRole("button", { name: "Enquire", exact: true })).toBeVisible();
    await expect(box.getByRole("button", { name: "Test drive", exact: true })).toBeVisible();
    await expect(box.getByRole("button", { name: /Reserve/ })).toHaveCount(0);

    // The year, km, fuel and gearbox are said once, in the line under the title; the specifications have the rest.
    const meta = box.locator("[data-meta]");
    await expect(meta).toContainText(/^\d{4}/);
    await expect(box.locator("dl")).toHaveCount(0);

    const viewport = page.viewportSize()!.height;
    expect((await price.boundingBox())!.y).toBeLessThan(viewport);
    expect((await call.boundingBox())!.y).toBeLessThan(viewport);
    expect((await meta.boundingBox())!.y).toBeLessThan(viewport);
  });

  test("holds its four buttons at 320px without sideways scroll, and nothing below moves on hydration", async ({ page, browser }) => {
    const viewport = { width: 320, height: 640 };
    await page.setViewportSize(viewport);
    const href = await firstCarHref(page);
    // The top of what follows the buy box, measured on the server render (no JavaScript) and after hydration.
    const below = (p: Page) => p.evaluate(() => document.querySelector("[data-testid=buy-box]")!.parentElement!.nextElementSibling!.getBoundingClientRect().top + scrollY);
    const noJs = await browser.newContext({ javaScriptEnabled: false, viewport });
    const before = await noJs.newPage();
    await before.goto(href);
    const serverTop = await below(before);
    await noJs.close();

    await page.goto(href);
    await page.waitForFunction(() => Object.keys(document.querySelector("main")!).some((k) => k.startsWith("__reactFiber")));
    const area = page.getByTestId("action-area");
    const buttons = area.locator("a, button").filter({ visible: true });
    await expect(buttons).toHaveCount(4);
    for (const b of await buttons.all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(await below(page)).toBe(serverTop);
  });

  test("does not scroll sideways at 320px, and Save sits at or above the price row", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(await firstCarHref(page));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const price = (await buyBox(page).getByText(/^€[\d,]+$/).filter({ visible: true }).boundingBox())!;
    const save = (await buyBox(page).getByRole("button", { name: "Save this car" }).boundingBox())!;
    expect(save.y).toBeLessThan(price.y + price.height);
  });

  test("a slim bar offers Call us, Enquire, Test drive and WhatsApp once the buy box buttons scroll away on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto(await firstCarHref(page));
    const bar = page.locator("[data-sticky-actions]");
    await expect(bar).toBeHidden();
    // One jump from above the buttons to well past them, after the page is watching: the bar must still notice.
    await page.waitForLoadState("networkidle");
    await page.mouse.wheel(0, 2000);
    await expect(bar.getByRole("link", { name: "Call us" })).toHaveAttribute("href", "tel:+35319060045");
    await expect(bar.getByRole("link", { name: /^WhatsApp/ })).toHaveAttribute("href", /^https:\/\/wa\.me\/35319060045\?text=/);
    for (const b of await bar.locator("a, button").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await bar.getByRole("button", { name: "Enquire" }).click();
    await expect(page.getByRole("dialog", { name: "Enquire" })).toBeVisible();
  });

  test("on a phone the compare pill rises above the call bar instead of covering it", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await page.goto(await firstCarHref(page));
    await page.waitForLoadState("networkidle");
    await page.getByTestId("buy-box").getByRole("button", { name: /^Compare / }).click();
    await page.mouse.wheel(0, 2000);
    const bar = page.locator("[data-sticky-actions]");
    await expect(bar.getByRole("button", { name: "Enquire" })).toBeVisible();
    const pill = page.getByRole("region", { name: "Compare cars" });
    await expect(async () => expect((await pill.boundingBox())!.y + (await pill.boundingBox())!.height).toBeLessThanOrEqual((await bar.boundingBox())!.y)).toPass();
  });

  test("Save this car beside Share saves the car and counts it in the header", async ({ page }) => {
    await page.goto(await firstCarHref(page));
    const save = buyBox(page).getByRole("button", { name: "Save this car" });
    await expect(save).toHaveAttribute("aria-pressed", "false");
    await save.click();
    await expect(save).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("banner").getByRole("link", { name: "Saved cars, 1" })).toBeVisible();
    const share = (await buyBox(page).getByText("Share", { exact: true }).boundingBox())!;
    const s = (await save.boundingBox())!;
    expect(s.width).toBe(44);
    // The heart sits at the top right beside the title, as in the mockup; Share is lower, beside the price.
    const title = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
    expect(s.y).toBeLessThan(title.y + title.height);
    expect(share.y).toBeGreaterThan(s.y);
  });
});

test.describe("on a desktop", () => {
  test.use({ viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false });

  test("the buy box is the right-hand column, flat, beside the photo and at its height", async ({ page }) => {
    await page.goto(await firstCarHref(page));
    const box = (await buyBox(page).boundingBox())!;
    const photo = (await page.getByTestId("gallery").boundingBox())!; // the photo and its strip, as one block
    expect(box.width).toBeGreaterThan(420);
    expect(box.x).toBeGreaterThan(photo.x + photo.width);
    expect(box.y).toBeLessThan(photo.y + photo.height);
    await expect(buyBox(page)).toHaveCSS("background-color", "rgba(0, 0, 0, 0)"); // no card behind it
    // Enquire and Test Drive share the first row; Call Us and WhatsApp the second.
    const at = async (role: "button" | "link", name: string) => (await buyBox(page).getByRole(role, { name: new RegExp(`^${name}`) }).boundingBox())!;
    const [enquire, drive, call, whatsapp] = [await at("button", "Enquire"), await at("button", "Test drive"), await at("link", "Call us"), await at("link", "WhatsApp")];
    expect(Math.round(enquire.y)).toBe(Math.round(drive.y));
    expect(Math.round(call.y)).toBe(Math.round(whatsapp.y));
    expect(call.y).toBeGreaterThan(enquire.y);
  });
});

test.describe("a sold car", () => {
  test.skip(!soldInPeriod, SKIP);

  test("reads Sold with no price, no Call Us and a way on to similar cars", async ({ page, request }) => {
    const { slug, soldAt } = soldInPeriod!;
    await page.goto(`/used-cars/${slug}`);
    const box = buyBox(page);
    // Sold shows once, on the photo (#298); the card under the title says it in words.
    await expect(box.getByText("Sold", { exact: true }).filter({ visible: true })).toHaveCount(0);
    await expect(page.getByRole("main").getByText("Sold", { exact: true }).filter({ visible: true })).toHaveCount(1);
    const note = (await box.getByText("This car is no longer for sale.").boundingBox())!;
    expect(note.y).toBeGreaterThan((await page.getByRole("heading", { level: 1 }).boundingBox())!.y);
    // Similar cars, not the make: it may have none left (#298).
    await box.getByRole("link", { name: "See similar cars" }).click();
    await expect(page).toHaveURL(/#similar$/);
    await expect(page.getByRole("heading", { name: "Similar cars" })).toBeInViewport();
    // Its alert says Sold, not the price it was.
    await box.getByRole("button", { name: "Notify me" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Sold", { exact: true })).toBeVisible();
    expect(await dialog.innerText()).not.toMatch(/€\d/);
    await dialog.getByRole("button", { name: /close/i }).first().click();
    await expect(box.getByText("Call now")).toHaveCount(0);
    await expect(box.getByRole("button", { name: "Save this car" })).toBeVisible();
    expect(await box.innerText()).not.toMatch(/€\d/);
    // No invitation to call in under the Sold card, and no call bar.
    await expect(page.getByText(/Call in to see it/)).toHaveCount(0);
    await expect(page.locator("[data-sticky-actions]")).toHaveCount(0);

    const html = await (await request.get(`/used-cars/${slug}`)).text();
    expect(html).not.toContain(soldAt!);
  });
});

const reserved = (cars as (Demo & { reserved?: boolean })[]).find((c) => c.reserved && !c.soldAt);
test("a reserved car says Reserved once, on its photo (#308)", async ({ page }) => {
  test.skip(!reserved, "No demo car is reserved");
  await page.goto(`/used-cars/${reserved!.slug}`);
  await expect(page.getByRole("main").getByText("Reserved", { exact: true }).filter({ visible: true })).toHaveCount(1);
  await expect(buyBox(page).getByText("A deposit has been paid on this car.")).toBeVisible();
});

type Rich = Demo & { features: string[]; maxSpeedMph?: number; description: string };
const rich = (cars as Rich[]).find((c) => !c.soldAt && c.features?.length > 12 && c.maxSpeedMph && c.description?.includes("\n"));
const ORDER = ["Year", "Mileage", "Fuel", "Transmission", "Body type", "Engine", "Colour", "Doors", "Seats", "Owners", "NCT expires"];
const taxed = cars.find((c) => !c.soldAt && c.co2GKm !== undefined && c.motorTaxEur !== undefined);
const section = (page: Page, name: string) => page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name, exact: true }) });

test.describe("the sections below the buy box", () => {
  test.skip(!rich, "No in-stock demo car has more than 12 features, a max speed and a multi-line description");

  test("Specifications show present rows in order, with no tax row and no top speed or 0 to 100 (#308)", async ({ page }) => {
    await page.goto(`/used-cars/${rich!.slug}`);
    const spec = section(page, "Specifications");
    const labels = await spec.locator("dt").allTextContents();
    const values = await spec.locator("dd").allTextContents();
    expect(labels.length).toBe(values.length);
    expect(labels.map((l) => ORDER.indexOf(l))).toEqual(labels.map((l) => ORDER.indexOf(l)).sort((a, b) => a - b));
    for (const l of labels) expect(ORDER).toContain(l);
    for (const v of values) expect(v.trim()).not.toMatch(/^$|undefined/);
    expect(labels.some((l) => /tax/i.test(l))).toBe(false);
    expect(labels).not.toContain("Max speed");
    expect(labels).not.toContain("0 to 100 km/h");
  });

  test("a car with its CO2 and motor tax shows both", async ({ page }) => {
    test.skip(!taxed, "No in-stock demo car has a CO2 figure and a motor tax");
    await page.goto(`/used-cars/${taxed!.slug}`);
    const labels = await section(page, "Specifications").locator("dt").allTextContents();
    expect(labels).toEqual(expect.arrayContaining(["CO2", "Motor tax"]));
  });

  test("Equipment shows 12 items, then all of them behind Show all", async ({ page }) => {
    await page.goto(`/used-cars/${rich!.slug}`);
    const n = rich!.features.length;
    const items = section(page, "Equipment").locator("li:visible");
    await expect(items).toHaveCount(12);
    await section(page, "Equipment").getByText(`Show all ${n}`).click();
    await expect(items).toHaveCount(n);
    await expect(section(page, "Equipment").getByText("Show fewer")).toBeVisible();
  });

  test("About this car keeps the dealer's line breaks", async ({ page }) => {
    await page.goto(`/used-cars/${rich!.slug}`);
    expect(await section(page, "About this car").locator("p").innerText()).toContain("\n");
  });

  test("Similar cars shows other cars in a carousel, and the page has one h1 and h2 sections", async ({ page }) => {
    await page.goto(`/used-cars/${rich!.slug}`);
    const cards = section(page, "Similar cars").locator("article");
    const n = await cards.count();
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(8);
    for (const href of await cards.locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href")))) expect(href).not.toBe(`/used-cars/${rich!.slug}`);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 2, name: "Specifications" })).toBeVisible();
  });

  for (const width of [360, 800, 1280]) {
    test(`at ${width}px Similar cars has no Pause, and on a phone no row of controls`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/used-cars/${rich!.slug}`);
      const row = page.getByRole("group", { name: "Similar cars" });
      await expect(row.locator("article").first()).toBeAttached();
      await expect(page.getByRole("button", { name: /^(Pause|Play) / })).toHaveCount(0);
      if (width < 768) await expect(row.locator("ul + div")).toBeHidden();
    });
  }
});

const ORIGIN = SITE_URL;
const jsonLd = async (page: Page) => {
  const scripts = page.locator('script[type="application/ld+json"]');
  await expect(scripts).toHaveCount(1);
  return JSON.parse((await scripts.textContent())!);
};
const description = (page: Page) => page.locator('meta[name="description"]').getAttribute("content");

test("an in-stock car page has a canonical URL, a description and Product plus Car JSON-LD", async ({ page }) => {
  const href = await firstCarHref(page);
  await page.goto(href);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${ORIGIN}${href}`);
  expect(await description(page)).toMatch(/Dublin 12, Co. Dublin\.$/);
  const ld = await jsonLd(page);
  expect(ld["@type"]).toEqual(expect.arrayContaining(["Car", "Product"]));
  const shown = await buyBox(page).getByText(/^€[\d,]+$/).filter({ visible: true }).textContent();
  expect(ld.offers.price).toBe(Number(shown!.replace(/\D/g, "")));
  expect(ld.offers.availability).toBe("https://schema.org/InStock");
});

test.describe("a sold car's metadata", () => {
  test.skip(!soldInPeriod, SKIP);

  test("is SoldOut with no price, and the description says Sold.", async ({ page }) => {
    await page.goto(`/used-cars/${soldInPeriod!.slug}`);
    const ld = await jsonLd(page);
    expect(ld.offers.availability).toBe("https://schema.org/SoldOut");
    expect(ld.offers).not.toHaveProperty("price");
    expect(await description(page)).toContain("Sold.");
  });
});

test("an unknown slug is a real 404", async ({ request }) => {
  expect((await request.get("/used-cars/not-a-car")).status()).toBe(404);
});
