import { readFileSync } from "node:fs";
import { join } from "node:path";
import { choose, optionLabels } from "./combo";
import { expect, test } from "@playwright/test";
import { DEALER_ADDRESS, SITE_NAME } from "../src/lib/site";

type Demo = { id: string; slug: string; make: string; model: string; modelSlug: string; soldAt?: string };
const cars: Demo[] = JSON.parse(readFileSync(join(process.cwd(), "src/lib/stock/demo-cars.json"), "utf8"));
const inStock = cars.filter((c) => !c.soldAt).sort((a, b) => Number(b.id) - Number(a.id));
const newest = inStock[0];

test("title, one h1 and a search that lands on used cars", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(`${SITE_NAME} | Car dealer in ${DEALER_ADDRESS.town}`);
  await expect(page.getByRole("heading", { level: 1, name: "Find your next car" })).toHaveCount(1);
  await page.waitForFunction(() => Object.keys(document.querySelector("main")!).some((k) => k.startsWith("__reactFiber")));
  await choose(page.getByLabel("Make", { exact: true }), newest.make);
  // The button says how many the list will show (#298).
  const n = inStock.filter((c) => c.make === newest.make).length;
  await page.getByRole("button", { name: n === 1 ? "Show 1 car" : `Show ${n} cars` }).click();
  await expect(page).toHaveURL(/\/used-cars\?/);
  expect(new URL(page.url()).searchParams.get("make")).toBe(newest.make.toLowerCase().replaceAll(" ", "-"));
});

test("picking a make narrows the model list, and a plain link under the search goes to Find a car", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => Object.keys(document.querySelector("main")!).some((k) => k.startsWith("__reactFiber")));
  const model = page.getByLabel("Model", { exact: true });
  const all = (await optionLabels(model)).length;
  await choose(page.getByLabel("Make", { exact: true }), newest.make);
  expect((await optionLabels(model)).length).toBeLessThan(all);
  await expect(page.getByRole("tab")).toHaveCount(0); // one search, no tabs (#305)
  await expect(page.getByRole("link", { name: "Can't see it? We'll find it for you." })).toHaveAttribute("href", "/find-a-car");
});

test("the hero has three calls to action: Estimate finance, the search and Find a car", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator("main section").first();
  await expect(hero.getByRole("link")).toHaveText(["Estimate finance", "Can't see it? We'll find it for you."]);
  await expect(hero.getByRole("button", { name: /^Show \d+ cars$/ })).toHaveCount(1);
});

// Typing into a drop-down is for a mouse and keyboard: a phone only picks (no keyboard rises over the list).
const desktop = async (browser: import("@playwright/test").Browser, baseURL: string | undefined) =>
  (await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false })).newPage();

test("on a phone the drop-downs only pick: the field cannot be typed into, however long the list", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => Object.keys(document.querySelector("main")!).some((k) => k.startsWith("__reactFiber")));
  await expect(page.getByLabel("Make", { exact: true })).toHaveAttribute("readonly", "");
});

test("the drop-downs are the site's own: typing narrows the list, Enter picks, Escape puts it back", async ({ browser, baseURL }) => {
  const page = await desktop(browser, baseURL);
  await page.goto("/");
  await page.waitForFunction(() => Object.keys(document.querySelector("main")!).some((k) => k.startsWith("__reactFiber")));
  expect(await page.locator("select").count()).toBe(0); // no browser drop-downs left
  const make = page.getByLabel("Make", { exact: true });
  await make.click();
  const options = page.getByRole("listbox").getByRole("option");
  const total = await options.count();
  await make.fill(newest.make.slice(0, 3).toLowerCase());
  expect(await options.count()).toBeLessThan(total);
  await expect(options.first()).toContainText(newest.make.slice(0, 3), { ignoreCase: true });
  await make.press("Enter");
  await expect(make).toHaveValue(newest.make);
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await make.click();
  await make.fill("zzzz");
  await expect(page.getByText("No match")).toBeVisible();
  await make.press("Escape");
  await expect(make).toHaveValue(newest.make); // what was typed is dropped, the pick stays
});

test("the drop-downs work from the keyboard: arrows move, Home and End jump, Enter picks, leaving closes", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => Object.keys(document.querySelector("main")!).some((k) => k.startsWith("__reactFiber")));
  const make = page.getByLabel("Make", { exact: true });
  await make.focus();
  await make.press("ArrowDown"); // opens on the chosen option, "Any"
  const options = page.getByRole("listbox").getByRole("option");
  await expect(make).toHaveAttribute("aria-expanded", "true");
  await make.press("ArrowDown");
  await make.press("ArrowDown");
  const third = (await options.nth(2).textContent())!.trim();
  await expect(make).toHaveAttribute("aria-activedescendant", /-opt-2$/);
  await make.press("End");
  await expect(make).toHaveAttribute("aria-activedescendant", new RegExp(`-opt-${(await options.count()) - 1}$`));
  await make.press("Home");
  await expect(make).toHaveAttribute("aria-activedescendant", /-opt-0$/);
  await make.press("ArrowDown");
  await make.press("ArrowDown");
  await make.press("Enter");
  await expect(make).toHaveValue(third);
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await make.press("ArrowDown");
  await expect(page.getByRole("listbox")).toHaveCount(1);
  await page.getByLabel("Model", { exact: true }).focus(); // focus leaves: the list closes
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(make).toHaveValue(third);
});

test("typing into a drop-down reached by keyboard opens its list right under the field", async ({ browser, baseURL }) => {
  const page = await desktop(browser, baseURL);
  await page.goto("/");
  await page.waitForFunction(() => Object.keys(document.querySelector("main")!).some((k) => k.startsWith("__reactFiber")));
  const make = page.getByLabel("Make", { exact: true });
  await make.focus(); // as Tab would: no click, no arrow key
  await page.keyboard.type(newest.make.slice(0, 2));
  const list = page.getByRole("listbox");
  await expect(list).toBeVisible();
  const [field, box] = [(await make.boundingBox())!, (await list.boundingBox())!];
  expect(Math.abs(box.x - field.x)).toBeLessThan(2);
  expect(box.y > field.y + field.height - 2 || box.y + box.height < field.y + 2).toBe(true); // just below it, or just above
  expect(Math.min(Math.abs(box.y - (field.y + field.height)), Math.abs(field.y - (box.y + box.height)))).toBeLessThan(12);
});

test("every model the search offers has a car in stock", async ({ page }) => {
  await page.goto("/");
  const offered = (await optionLabels(page.getByLabel("Model", { exact: true }))).filter((l) => l !== "Any");
  const liveModels = new Set(inStock.map((c) => c.model));
  expect(offered.length).toBeGreaterThan(0);
  for (const model of offered) expect(liveModels.has(model), model).toBe(true);
});

test("the search offers only makes that have a car in stock", async ({ page }) => {
  await page.goto("/");
  const offered = (await optionLabels(page.getByLabel("Make", { exact: true }))).filter((l) => l !== "Any");
  const inStockMakes = new Set(inStock.map((c) => c.make));
  expect(offered.length).toBeGreaterThan(0);
  // A make with no logo shows its initials before the name ("LRLand Rover").
  for (const make of offered) expect([...inStockMakes].some((m) => make.endsWith(m)), make).toBe(true);
});

test("featured stock: the newest in-stock cars and View all stock", async ({ page }) => {
  await page.goto("/");
  const section = page.locator("section").filter({ has: page.getByRole("heading", { name: "Featured stock" }) });
  await expect(page.getByRole("group", { name: "Featured stock" })).toHaveCount(0); // a grid, not a carousel
  const cards = section.locator("article");
  await expect(cards).toHaveCount(Math.min(6, inStock.length));
  await expect(cards.first().locator("a").first()).toHaveAttribute("href", `/used-cars/${newest.slug}`);
  await expect(section.getByRole("link", { name: "View all stock" })).toHaveAttribute("href", "/used-cars");
});

test.describe("desktop pointer", () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test("the trust icons are all the same size", async ({ page }) => {
    await page.goto("/");
    for (const icon of await page.getByRole("region", { name: "Why buy from us" }).locator("svg").all()) {
      const box = (await icon.boundingBox())!;
      expect([box.width, box.height]).toEqual([20, 20]);
    }
  });
});

// Tailwind's active:scale-* sets the scale property; a transition that only lists transform makes the press snap (#45).
test("press feedback eases scale, and header links are 44px tall", async ({ page }) => {
  await page.goto("/");
  for (const el of [page.getByRole("button", { name: /^Show \d+ cars$/ }), page.getByRole("main").getByRole("link", { name: "Estimate finance" })]) {
    await expect(el).toHaveCSS("transition-property", /\bscale\b/);
  }
  // A card never scales on press: on iOS that cancelled the photo swipe inside it (#44). Its body lightens instead.
  await expect(page.locator("article[data-card]").first()).toHaveCSS("scale", "none");
  expect(await page.locator("article[data-card][class*='active:scale']").count()).toBe(0);
  for (const link of await page.getByRole("navigation", { name: "Main" }).getByRole("link").filter({ visible: true }).all()) {
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test("reviews, the trust strip and finance banner, and AutoDealer JSON-LD", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "What customers say" })).toBeVisible();
  const main = page.getByRole("main");
  for (const [name, href] of [
    [/^12 month warranty/, "/warranty"],
    [/^Finance/, "/finance"],
    [/^Trade-ins/, "/trade-in"],
    [/^Test drives/, "/test-drive"],
    ["Check finance options", "/finance"],
    ["Estimate finance", "/finance"],
  ] as const) {
    await expect(main.getByRole("link", { name })).toHaveAttribute("href", href);
  }
  const scripts = page.locator('script[type="application/ld+json"]');
  await expect(scripts).toHaveCount(1);
  const data = JSON.parse((await scripts.textContent())!);
  expect(data["@type"]).toBe("AutoDealer");
  expect(data).not.toHaveProperty("aggregateRating");
});

test("the hero uses the dealer's photo, and the header logo is the vector one, in the colour that reads on the theme", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.locator("main section").first().locator("img").first()).toHaveAttribute("src", "/brand/hero.webp");
  await expect(page.getByRole("banner").getByRole("img", { name: SITE_NAME })).toHaveAttribute("src", "/brand/logo-on-light.svg");
  for (const path of ["/brand/hero.webp", "/brand/hero-dusk.webp", "/brand/service.webp", "/brand/about.webp", "/brand/logo.svg", "/brand/logo-on-light.svg"]) expect((await request.get(path)).status(), path).toBe(200);
});

test("the dark theme shows the dusk hero instead of the day one", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
  const hero = page.locator("main section").first();
  await expect(hero.locator('img[src="/brand/hero-dusk.webp"]')).toBeVisible();
  await expect(hero.locator('img[src="/brand/hero.webp"]')).toBeHidden();
});

test("every item in the trust strip is a link with the same padding, so the row lines up", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const links = page.getByRole("region", { name: "Why buy from us" }).getByRole("link");
  await expect(links).toHaveCount(4);
  const boxes = await Promise.all((await links.all()).map((l) => l.boundingBox()));
  expect(new Set(boxes.map((b) => Math.round(b!.y))).size).toBe(1);
  expect(new Set(boxes.map((b) => Math.round(b!.height))).size).toBe(1);
});

test("at 320px nothing scrolls sideways and the search selects stack; from 360px they sit two to a row", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const make = await page.getByLabel("Make", { exact: true }).boundingBox();
  const model = await page.getByLabel("Model", { exact: true }).boundingBox();
  expect(model!.y).toBeGreaterThan(make!.y + make!.height);
  await page.setViewportSize({ width: 360, height: 640 });
  const make2 = await page.getByLabel("Make", { exact: true }).boundingBox();
  const model2 = await page.getByLabel("Model", { exact: true }).boundingBox();
  expect(make2!.y).toBe(model2!.y);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the search still lands on used cars", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: `Show ${inStock.length} cars` }).click(); // the count is in the page as served
    await expect(page).toHaveURL(/\/used-cars/); // the drop-downs need scripts to pick from; the search still goes to the stock
  });
});


test("browse by make comes before browse by type, and both link into the stock", async ({ page }) => {
  await page.goto("/");
  const types = page.getByRole("region", { name: "Browse by type" });
  const makes = page.getByRole("region", { name: "Browse by make" });
  expect((await makes.boundingBox())!.y).toBeLessThan((await types.boundingBox())!.y);
  // A tile per commercial body type in stock, each counting in its own word, then the used body types.
  await expect(types.getByRole("link", { name: /^Pickups/ })).toHaveAttribute("href", "/commercial/pickups");
  await expect(types.getByRole("link", { name: /^Pickups/ })).toContainText("1 pickup");
  await expect(types.getByRole("link", { name: /^Vans/ })).toHaveAttribute("href", "/commercial/vans");
  await expect(types.getByRole("link", { name: /^Vans/ })).toContainText("5 vans");
  await expect(types.getByRole("link").nth(2)).toHaveAttribute("href", /^\/used-cars\/[a-z-]+$/);
  await expect(makes.getByRole("link", { name: "All makes" })).toHaveAttribute("href", "/makes");
  await expect(makes.getByRole("listitem").first().getByRole("link")).toHaveAttribute("href", /^\/makes\/[a-z-]+$/);
});

test("browse by make: only the makes in stock, each with its count, busiest first", async ({ page }) => {
  await page.goto("/");
  // One row on a phone (#305), two from 640px that scroll together, the makes alternating between them. A make we do not have is left
  // to the Makes page.
  const rows = page.getByRole("region", { name: "Browse by make" }).getByRole("list");
  await expect(rows).toHaveCount(1);
  const all: string[] = [];
  for (const row of await rows.all()) {
    const labels = (await row.getByRole("listitem").allTextContents()).map((t) => t.trim());
    const counts = labels.map((l) => Number(l.match(/(\d+)$/)?.[1]));
    expect(counts.every((n) => n > 0)).toBe(true); // a count on every chip, never 0
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    all.push(...labels);
  }
  expect(all.some((l) => l.startsWith("Audi"))).toBe(false); // popular, never stocked in the demo
});

test("visit us: the address, hours and the way there on a phone, with no map loaded; the map from 640px", async ({ page }) => {
  const maps: string[] = [];
  page.on("request", (r) => { if (r.url().startsWith("https://maps.google.com/")) maps.push(r.url()); });
  await page.route("https://maps.google.com/**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.goto("/");
  await page.waitForFunction(() => Object.keys(document.querySelector("main")!).some((k) => k.startsWith("__reactFiber")));
  const visit = page.getByRole("region", { name: "Visit us" });
  await visit.scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(500);
  await expect(visit.locator("address")).toBeVisible();
  await expect(visit.getByRole("link", { name: /Get directions/i })).toBeVisible();
  await expect(visit.getByRole("heading", { name: "Opening hours" })).toBeVisible();
  await expect(visit.locator("iframe")).toHaveCount(0);
  expect(maps).toEqual([]); // a phone never fetches the map (#305)
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(visit.locator("iframe")).toBeVisible();
  await expect.poll(() => maps.length).toBeGreaterThan(0);
  await expect(page.getByRole("region", { name: "Browse by make" }).getByRole("list")).toHaveCount(2);
});

test("the make chips show the maker's logo, and it loads", async ({ page }) => {
  await page.goto("/");
  const logo = page.locator('section[aria-labelledby="browse-by-make"] a img').first();
  await logo.scrollIntoViewIfNeeded(); // lazy images load when they near the screen
  await expect(logo).toBeVisible();
  await expect.poll(() => logo.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
});

test("at phone width the home page has no layout shift, the reviews row's nudge included", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number };
    w.__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { hadRecentInput: boolean; value: number })[]) if (!e.hadRecentInput) w.__cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/");
  await page.waitForLoadState("load");
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += 400) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(60);
  }
  await page.getByRole("group", { name: "Google reviews" }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500); // the nudge runs and ends
  expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeLessThan(0.05);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width); // nothing pushed the page sideways
});
