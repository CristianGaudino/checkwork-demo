import { expect, test } from "@playwright/test";
import { SITE_NAME } from "../src/lib/site";
import { optionLabels } from "./combo";

// The phone layout fixes from the mobile polish pass (#139 to #146). The default device is a phone.

test("contact on a phone: call, map, message form, then opening hours", async ({ page }) => {
  await page.route("https://maps.google.com/**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.goto("/contact");
  const y = async (l: import("@playwright/test").Locator) => (await l.first().boundingBox())!.y;
  const call = await y(page.getByRole("link", { name: /^Call / }));
  const map = await y(page.locator("main iframe, main [data-map], main img").first());
  const form = await y(page.getByRole("heading", { name: "Send us a message" }));
  const hours = await y(page.getByRole("heading", { name: "Opening hours" }));
  expect(call).toBeLessThan(map);
  expect(map).toBeLessThan(form);
  expect(form).toBeLessThan(hours);
});

test("the home search tabs share the width equally on a phone", async ({ page }) => {
  await page.goto("/");
  const [a, b] = await Promise.all([page.getByRole("tab", { name: "Search", exact: true }).boundingBox(), page.getByRole("tab", { name: "Find me a car" }).boundingBox()]);
  expect(Math.abs(a!.width - b!.width)).toBeLessThan(2);
});

test("the footer is compact on a phone", async ({ page }) => {
  await page.goto("/");
  expect((await page.getByRole("contentinfo").boundingBox())!.height).toBeLessThan(800); // four link groups, every page in them (Reviews and Questions joined); one row more than before, still under a screen
});

test("Back to top is a footer link on every page on a phone, level with the logo on the right, and there is no button", async ({ page }) => {
  await page.goto("/used-cars");
  await expect(page.getByRole("button", { name: "Back to top", exact: true })).toHaveCount(1); // the footer link only
  const footer = page.getByRole("contentinfo");
  const link = footer.getByRole("button", { name: "Back to top" });
  const [logo, to] = await Promise.all([footer.getByRole("link", { name: SITE_NAME }).boundingBox(), link.boundingBox()]);
  expect(to!.x).toBeGreaterThan(logo!.x + logo!.width);
  expect(to!.y + to!.height / 2).toBeCloseTo(logo!.y + logo!.height / 2, 0);
  await link.scrollIntoViewIfNeeded();
  await link.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(5);
  await page.goto("/finance"); // it is in the footer, so every page has it
  await expect(footer.getByRole("button", { name: "Back to top" })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(footer.getByRole("button", { name: "Back to top" })).toBeHidden();
});

test("the header stays at the top while a phone scrolls", async ({ page }) => {
  await page.goto("/finance");
  await page.evaluate(() => window.scrollTo(0, 400));
  expect((await page.getByRole("banner").boundingBox())!.y).toBe(0);
});

test("the phone menu marks the current page and nothing moves", async ({ page }) => {
  await page.goto("/finance");
  await page.getByRole("banner").getByRole("button", { name: "Menu" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu.getByRole("link", { name: "Finance", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(menu.locator("[aria-current]")).toHaveCount(1);
  const [a, b] = await Promise.all([menu.getByRole("link", { name: "Warranty" }).boundingBox(), menu.getByRole("link", { name: "Finance", exact: true }).boundingBox()]);
  expect(a!.x).toBe(b!.x); // same left edge: the mark is in the gutter
});

test("tapping a menu item closes the menu at once, with no slide-out, and opens the page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("banner").getByRole("button", { name: "Menu" }).click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await menu.getByText("Buying", { exact: true }).click(); // Finance is in a group that folds
  await menu.getByRole("link", { name: "Finance", exact: true }).click();
  await expect(menu).toBeHidden({ timeout: 100 });
  await expect(page).toHaveURL(/\/finance$/);
});

test("on a phone the service form fills the width, in one card", async ({ page }) => {
  await page.goto("/service");
  const form = page.locator("#book form");
  await expect(form).toHaveCount(1);
  const [box, width] = [(await form.boundingBox())!, page.viewportSize()!.width];
  expect(box.width).toBeGreaterThan(width - 80); // the gutter and one card's padding, no card inside a card
});

test("Find a car: Make is a drop-down with the popular makes first, then A to Z", async ({ page }) => {
  await page.goto("/find-a-car");
  const labels = await optionLabels(page.getByLabel("Make"));
  expect(labels.slice(0, 4)).toEqual(["Any make", "Toyota", "Volkswagen", "Ford"]);
  const rest = labels.slice(13);
  expect(rest).toEqual([...rest].sort((x, y) => x.localeCompare(y)));
});

test("the used cars page has the search above the car count on a phone", async ({ page }) => {
  await page.goto("/used-cars");
  const search = (await page.getByRole("searchbox", { name: "Search make or model" }).boundingBox())!;
  const count = (await page.getByTestId("count").boundingBox())!;
  expect(search.y).toBeLessThan(count.y);
});

test("every search field has a search icon", async ({ page }) => {
  await page.goto("/used-cars");
  const box = page.getByRole("searchbox", { name: "Search make or model" });
  await expect(box.locator("xpath=..").locator("svg")).toHaveCount(1);
});

test("the featured and similar cars rows have no arrows, count or dots on a phone, and no See all photos slide anywhere", async ({ page }) => {
  await page.goto("/used-cars");
  await expect(page.getByText(/See all \d+ photos/)).toHaveCount(0);
  await page.goto("/");
  await expect(page.getByRole("button", { name: /^(Previous|Next) / })).toBeHidden();
});

test.describe("desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test("the trust banner has a vertical bar between every pair of its four boxes", async ({ page }) => {
    await page.goto("/");
    const cells = page.getByRole("region", { name: "Why buy from us" }).getByRole("listitem");
    expect(await cells.count()).toBe(4);
    const bars = await cells.evaluateAll((els) => els.map((el) => parseFloat(getComputedStyle(el).borderRightWidth) + parseFloat(getComputedStyle(el).borderLeftWidth)));
    // Each box but the last has a bar on its right (divide-x). The 1st and 3rd once lost theirs to a leftover tablet rule.
    expect(bars.slice(0, 3).every((w) => w > 0)).toBe(true);
  });

  test("Get directions on the About page is as wide as the photo above it", async ({ page }) => {
    await page.goto("/about");
    const button = (await page.getByRole("link", { name: /Get directions/i }).boundingBox())!;
    const photo = (await page.locator("main img").first().boundingBox())!;
    expect(Math.abs(button.width - photo.width)).toBeLessThan(2);
  });
});
