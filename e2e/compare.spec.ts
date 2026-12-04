import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

// A tap before React attaches does nothing.
async function ready(page: Page) {
  await page.waitForFunction(() => Object.keys(document.querySelector("main")!).some((k) => k.startsWith("__reactFiber")));
}
// The first n car pages from the list, in order. Compare is on the car page and on each card in the list.
async function carPaths(page: Page, n: number) {
  await page.goto("/used-cars");
  const hrefs = await page.locator("article h2 a").evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
  return hrefs.slice(0, n);
}
async function compare(page: Page, path: string) {
  await page.goto(path);
  await ready(page);
  const button = page.getByTestId("buy-box").getByRole("button", { name: /^Compare / });
  await button.click();
  return button;
}
async function openCompare(page: Page, n: number) {
  const paths = await carPaths(page, n);
  for (const p of paths) await compare(page, p);
  await page.goto("/compare");
  await ready(page);
}
const cards = (page: Page) => page.getByTestId("compare-card");

test("a card in the list has a compare button beside the heart, named for its car, that adds it without opening it", async ({ page }) => {
  await page.goto("/used-cars");
  await ready(page);
  const card = page.locator("article").first();
  const saveName = (await card.getByRole("button", { name: /^Save / }).getAttribute("aria-label"))!;
  const button = card.getByRole("button", { name: saveName.replace(/^Save/, "Compare"), exact: true }); // named for its car, as the heart is
  await expect(card.getByRole("button", { name: /^Save / })).toHaveCount(1);
  await expect(button).toHaveAttribute("aria-pressed", "false");
  const box = (await button.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  await button.click();
  await expect(page).toHaveURL(/\/used-cars$/); // not a card tap
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("region", { name: "Compare cars" }).getByRole("link", { name: "Compare (1)" }).click();
  await expect(cards(page)).toHaveCount(1);
});

test("pick two cars on their pages: the compare page has a card each, and a place for a third", async ({ page }) => {
  const [a, b] = await carPaths(page, 2);
  await expect(await compare(page, a)).toHaveAttribute("aria-pressed", "true");
  await compare(page, b);
  await page.getByRole("region", { name: "Compare cars" }).getByRole("link", { name: "Compare (2)" }).click();
  await expect(page).toHaveURL(/\/compare$/);
  await expect(page.getByRole("heading", { level: 1, name: "Compare cars" })).toBeVisible();
  await expect(cards(page)).toHaveCount(2);
  await expect(page.getByTestId("compare-placeholder")).toHaveCount(1);
  await expect(page.getByTestId("compare-placeholder")).toHaveAttribute("href", "/used-cars"); // the whole card is the link
  await expect(page.getByTestId("compare-placeholder")).toHaveText("Add a car");
  await expect(page.getByRole("button", { name: "Add a car" })).toHaveCount(0); // no separate button
  for (const row of ["Price", "Hire purchase", "Year", "Mileage", "Fuel", "Transmission", "Engine", "Body type", "NCT expires", "Equipment"]) await expect(cards(page).first().getByText(row, { exact: true })).toBeVisible();
  // The monthly figures carry the lender's wording, and the equipment opens on its card.
  await expect(page.getByText(/^This is an estimate only.*Representative example/)).toBeVisible();
  await cards(page).first().getByText("Show equipment").click();
  await expect(cards(page).first().getByRole("listitem").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Compare cars" })).toHaveCount(0); // the bar is for the other pages
});

test("one car: its card and a placeholder to add the next, beside it and not a link underneath", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openCompare(page, 1);
  await expect(cards(page)).toHaveCount(1);
  const placeholder = page.getByTestId("compare-placeholder");
  await expect(placeholder).toBeVisible();
  const card = (await cards(page).boundingBox())!;
  const slot = (await placeholder.boundingBox())!;
  expect(slot.x).toBeGreaterThan(card.x + card.width - 1); // to the right of it
  expect(Math.abs(slot.y - card.y)).toBeLessThan(2); // on the same row
  // Nothing to mark with one car.
  await expect(page.getByText(/^(Higher|Lower|Highest|Lowest)$/)).toHaveCount(0);
});

test("two cars: each row says which is higher and which is lower", async ({ page }) => {
  await openCompare(page, 2);
  const price = (i: number) => cards(page).nth(i).locator("dl > div").filter({ hasText: /^Price/ });
  const rows = [await price(0).textContent(), await price(1).textContent()];
  // Different prices: one card is Lower, the other Higher.
  expect(rows.filter((m) => m!.includes("Lower")).length).toBe(1);
  expect(rows.filter((m) => m!.includes("Higher")).length).toBe(1);
  // Lower is good news for a price, so its marker is green; Higher is red. The word and the arrow are there too, so colour is never the only sign.
  await expect(page.getByText("Lower", { exact: true }).first()).toHaveCSS("color", "rgb(22, 101, 52)");
  await expect(page.getByText("Higher", { exact: true }).first()).toHaveCSS("color", "rgb(163, 33, 26)");
});

test("remove a car with an Undo, and Clear all with an Undo, which puts the list back", async ({ page }) => {
  await openCompare(page, 2);
  await cards(page).first().getByRole("button", { name: /^Remove/ }).click();
  await expect(cards(page)).toHaveCount(1);
  await expect(page.getByTestId("toast")).toContainText("Removed");
  await page.getByTestId("toast").getByRole("button", { name: "Undo" }).click();
  await expect(cards(page)).toHaveCount(2);

  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(page.getByRole("heading", { name: "Nothing to compare yet" })).toBeVisible();
  await expect(page.getByTestId("toast")).toContainText("Compare list cleared");
  await page.getByTestId("toast").getByRole("button", { name: "Undo" }).click();
  await expect(cards(page)).toHaveCount(2);
});

test("Clear all is at the top, above the cards", async ({ page }) => {
  await openCompare(page, 2);
  const clear = (await page.getByRole("button", { name: "Clear all" }).boundingBox())!;
  const card = (await cards(page).first().boundingBox())!;
  expect(clear.y + clear.height).toBeLessThanOrEqual(card.y);
});

test("a fourth car is refused and said so, and the list stays at three", async ({ page }) => {
  const paths = await carPaths(page, 4);
  for (const p of paths.slice(0, 3)) await compare(page, p);
  const fourth = await compare(page, paths[3]);
  await expect(fourth).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId("toast")).toContainText("You can compare up to three cars.");
  await expect(page.getByTestId("toast")).toBeVisible();
  await expect(page.getByRole("region", { name: "Compare cars" })).toContainText("Compare (3)");
});

test("the compare page is empty to start with and not indexed", async ({ page }) => {
  await page.goto("/compare");
  await ready(page);
  await expect(page.getByRole("heading", { name: "Nothing to compare yet" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("three cars: up, down and a dash for the one between, and symbols only on screen", async ({ page }) => {
  await openCompare(page, 3);
  await expect(cards(page)).toHaveCount(3);
  await expect(page.getByTestId("compare-placeholder")).toHaveCount(0); // full: no empty place
  const price = (i: number) => cards(page).nth(i).locator("dl > div").filter({ hasText: /^Price/ });
  const texts = [await price(0).textContent(), await price(1).textContent(), await price(2).textContent()];
  expect(texts.filter((t) => t!.includes("▲")).length).toBe(1); // highest
  expect(texts.filter((t) => t!.includes("▼")).length).toBe(1); // lowest
  expect(texts.filter((t) => t!.includes("Middle")).length).toBe(1); // the one between: a dash, and Middle for a screen reader
  // The marks are symbols: no Higher, Lower, Highest or Lowest is drawn. (Screen readers still get the word.)
  for (const word of ["Highest", "Lowest", "Middle"]) await expect(page.getByText(word, { exact: true }).first()).toHaveCSS("position", "absolute");
});

test("on a car page, Compare in the pill opens the list with that car in it", async ({ page }) => {
  const [a, b] = await carPaths(page, 2);
  await compare(page, a); // one car picked
  await page.goto(b); // looking at a different car
  await ready(page);
  await page.getByRole("region", { name: "Compare cars" }).getByRole("link", { name: "Compare (1)" }).click();
  await expect(page).toHaveURL(/\/compare$/);
  await expect(cards(page)).toHaveCount(2); // the one picked, and the one that was open
  await expect(cards(page).nth(0).getByRole("heading").getByRole("link")).toHaveAttribute("href", b); // newest first
});

test("each compare card has swipeable photos, like a stock card", async ({ page }) => {
  await openCompare(page, 2);
  for (const card of await cards(page).all()) {
    const carousel = card.getByRole("group", { name: /^Photos of / });
    await expect(carousel).toBeVisible();
    await expect(carousel.getByRole("group", { name: /^Photo \d+ of / }).first()).toBeVisible();
    await carousel.scrollIntoViewIfNeeded(); // the later photos load near the screen, as they would while scrolling
    // The rest of the photos load after the card is near the screen; then there is more than one screen of them to swipe through.
    await expect.poll(() => carousel.evaluate((el) => el.scrollWidth > el.clientWidth * 2)).toBe(true);
  }
});

test.describe("desktop pointer", () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test("the compare pill folds down to a small button and opens again", async ({ page }) => {
    const [a] = await carPaths(page, 1);
    await compare(page, a);
    const bar = page.getByRole("region", { name: "Compare cars" });
    await bar.getByRole("button", { name: "Hide" }).click();
    await expect(bar.getByRole("link", { name: "Compare" })).toHaveCount(0);
    const show = bar.getByRole("button", { name: "Show compare, 1 of 3" });
    await expect(show).toBeFocused(); // the button swapped in takes focus
    await show.click();
    const hide = bar.getByRole("button", { name: "Hide" });
    await expect(hide).toBeFocused();
    await expect(bar).toContainText("1 of 3 to compare");
    // A later mount takes none: the bar is gone on /compare and back on the car page, with no reload in between.
    await bar.getByRole("link", { name: "Compare" }).click();
    await expect(page).toHaveURL(/\/compare/);
    await ready(page);
    await cards(page).first().getByRole("heading").getByRole("link").click();
    await expect(page).toHaveURL(a);
    await expect(hide).toBeVisible();
    await expect(hide).not.toBeFocused();
  });

  test("a compare card shows photo arrows on hover and the next one moves the photo", async ({ page }) => {
    await openCompare(page, 2);
    const card = cards(page).first();
    const carousel = card.getByRole("group", { name: /^Photos of / });
    await expect.poll(() => carousel.evaluate((el) => el.scrollWidth > el.clientWidth * 2)).toBe(true);
    await card.hover();
    const next = card.getByRole("button", { name: "Next photo" });
    await expect(next).toBeVisible();
    await expect(next).toHaveCSS("opacity", "1");
    await next.click();
    await expect.poll(() => carousel.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  });

  test("the figures start on the same line in every card, whatever the title does", async ({ page }) => {
    await openCompare(page, 3);
    await expect(cards(page)).toHaveCount(3); // they arrive after the page does
    const tops = await cards(page).evaluateAll((cs) => cs.map((c) => c.querySelector("dl")!.getBoundingClientRect().top));
    expect(tops.length).toBe(3);
    expect(new Set(tops.map(Math.round)).size).toBe(1);
    const photos = await cards(page).evaluateAll((cs) => cs.map((c) => c.querySelector("div")!.getBoundingClientRect().height));
    expect(Math.max(...photos) - Math.min(...photos)).toBeLessThan(2); // the same size, give or take a rounded pixel
  });

  test("the compare pill and the undo toast share one shape", async ({ page }) => {
    const [a] = await carPaths(page, 1);
    await compare(page, a);
    await page.goto("/used-cars");
    const bar = page.getByRole("region", { name: "Compare cars" });
    const barRadius = await bar.evaluate((el) => getComputedStyle(el).borderRadius);
    await bar.getByRole("button", { name: "Clear" }).click();
    const toast = page.getByTestId("toast");
    await expect(toast).toBeVisible();
    expect(await toast.evaluate((el) => getComputedStyle(el).borderRadius)).toBe(barRadius);
  });
});

test("the placeholder is about as tall as the compare card that replaces it, and starts where it starts", async ({ page }) => {
  await openCompare(page, 2);
  await page.route("**/api/saved-cars**", async (r) => {
    await new Promise((done) => setTimeout(done, 800));
    await r.continue();
  });
  await page.reload();
  await expect(page.locator("[data-skeleton]")).toHaveCount(2); // hydrated: two placeholders, one per saved car
  const skeleton = (await page.locator("[data-skeleton]").first().boundingBox())!;
  const card = (await cards(page).first().boundingBox())!;
  expect(Math.abs(card.height - skeleton.height)).toBeLessThan(8);
  expect(Math.abs(card.y - skeleton.y)).toBeLessThan(8); // the count row and the legend above the cards are held while they load
});

test("on a phone the compare bar is only a small pill, clear of the car page's call bar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const [a] = await carPaths(page, 1);
  await compare(page, a);
  const pill = page.getByRole("region", { name: "Compare cars" });
  await expect(pill).toHaveText("Compare (1)");
  await expect(pill.getByRole("button")).toHaveCount(0); // no Clear or Hide: Clear all is on /compare
  expect((await pill.boundingBox())!.height).toBeLessThanOrEqual(48);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const bar = page.locator("[data-sticky-actions]");
  await expect(bar).not.toHaveClass(/invisible/);
  await expect(async () => expect((await pill.boundingBox())!.y + (await pill.boundingBox())!.height).toBeLessThanOrEqual((await bar.boundingBox())!.y)).toPass();
});

test("on a phone /compare shows two cars side by side, their names held at the top, and the third a sideways scroll away", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openCompare(page, 3);
  await expect(cards(page)).toHaveCount(3);
  const [one, two, three] = await Promise.all([0, 1, 2].map(async (i) => (await cards(page).nth(i).boundingBox())!));
  expect(Math.abs(one.y - two.y)).toBeLessThan(2); // one row
  expect(two.x).toBeGreaterThan(one.x + one.width - 1);
  expect(two.x + two.width).toBeLessThanOrEqual(390);
  expect(three.x).toBeGreaterThanOrEqual(390); // off to the right
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390); // the cards scroll, not the page
  // Scrolled down to the figures, the names are still on screen under the header.
  await cards(page).first().locator("dl > div").filter({ hasText: /^NCT expires/ }).scrollIntoViewIfNeeded();
  const names = page.locator("[data-compare-names] p");
  await expect(names.first()).toBeInViewport();
  await cards(page).nth(2).locator("h2").scrollIntoViewIfNeeded();
  const third = (await cards(page).nth(2).boundingBox())!;
  expect(third.x).toBeGreaterThanOrEqual(0);
  expect(third.x + third.width).toBeLessThanOrEqual(390);
  await expect(names.nth(2)).toBeInViewport(); // the names followed the cards sideways
});
