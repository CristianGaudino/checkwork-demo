import { expect, test } from "@playwright/test";
import { unfold } from "./open";
import type { Page } from "@playwright/test";
import { choose } from "./combo";
import { stubTurnstile } from "./turnstile";

// Runs only on the local server with fake backends: it must never send a lead to a deployed site.
test.skip(Boolean(process.env.E2E_BASE_URL), "Lead specs never run against a deployed site");

// A tap before React attaches does nothing.
async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForFunction(() => Object.keys(document.querySelector("main")!).some((k) => k.startsWith("__reactFiber")));
}

test.beforeEach(async ({ page }) => stubTurnstile(page));

test("a find-a-car request is the car and a typed budget, then the details, and ends on the thanks", async ({ page }) => {
  await open(page, "/find-a-car");
  await expect(page.getByRole("heading", { level: 1, name: "Find a car" })).toBeVisible();
  await expect(page.getByText(/No obligation/)).toHaveCount(1); // said once, in the line above the form
  const next = page.getByRole("button", { name: "Next", exact: true });
  await expect(page.getByRole("heading", { name: /^Step 1 of 2/ })).toBeVisible();
  // One of make, model or type is needed before Next.
  await next.click();
  await expect(page.getByText("Add a make, a model or a type of car.", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Step 1 of 2/ })).toBeVisible();
  await choose(page.getByLabel("Make"), "Toyota");
  // The budget is typed, not a slider: a word is refused, a figure is tidied with commas.
  await expect(page.getByRole("slider")).toHaveCount(0);
  const budget = page.getByLabel(/^Top budget/);
  await expect(budget).toHaveAttribute("inputmode", "numeric");
  await budget.fill("lots");
  await next.click();
  await expect(page.getByText("Enter your budget in euros, numbers only.")).toBeVisible();
  await budget.fill("20000");
  await budget.blur();
  await expect(budget).toHaveValue("20,000");
  await next.click();

  // No photos and no required message: the details are the last step, with an optional note.
  await expect(page.getByRole("heading", { name: /^Step 2 of 2/ })).toBeVisible();
  await expect(page.getByLabel(/^Anything else/)).toHaveValue("");
  await page.getByLabel("Name").fill("Test buyer");
  await page.getByLabel("Phone").fill("087 123 4567");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Find it for me" }).click();

  const thanks = page.getByRole("heading", { name: "Thanks, we'll look for it." });
  await expect(thanks).toBeFocused();
  await expect(page.getByRole("link", { name: "Back to used cars" })).toHaveAttribute("href", "/used-cars");
});

test("from 1024px the header links both form pages", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/used-cars");
  const header = page.getByRole("banner");
  await header.getByRole("link", { name: "Sell or trade in", exact: true }).click();
  await expect(page).toHaveURL(/\/sell-your-car$/);
  await page.getByRole("contentinfo").getByRole("link", { name: "Find a car" }).click();
  await expect(page).toHaveURL(/\/find-a-car$/);
});

test("on a phone the form pages are in the footer, not the header, and the header fits 320px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/used-cars");
  for (const [name, href] of [
    ["Trade in your car", "/trade-in"],
    ["Find a car", "/find-a-car"],
  ]) {
    await expect(page.getByRole("banner").getByRole("link", { name, exact: true })).toBeHidden();
    await expect((await unfold(page.getByRole("contentinfo"))).getByRole("link", { name })).toHaveAttribute("href", href);
  }
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("the find-a-car page says how it works in one line and fits a 320px screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, "/find-a-car");
  await expect(page.getByRole("heading", { name: "Find a car", level: 1 })).toBeVisible();
  await expect(page.getByText(/^Tell us what you want, we look for it/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "How it works" })).toHaveCount(0);
  await expect(page.getByText("Prefer to talk?")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

// The guided contact form: pick what you need, answer, give your details. "Something else" needs the message; /service opens on its topic.
async function next(page: Page) {
  await page.getByRole("button", { name: "Next", exact: true }).click();
}
test("/contact: Something else needs the message text, then ends on the thanks", async ({ page }) => {
  await open(page, "/contact");
  await expect(page.getByRole("heading", { level: 1, name: "Contact" })).toBeVisible();
  await page.getByText("Something else", { exact: true }).click(); // moves on by itself
  await expect(page.getByText("Step 2 of 3")).toBeVisible(); // a second tap too soon lands on the step that is leaving
  await next(page); // nothing typed yet
  await expect(page.locator("p", { hasText: "Tell us how we can help." })).toBeVisible();
  await page.getByLabel("How can we help?").fill("Do you service Fords?");
  await next(page);
  await page.getByLabel("Name").fill("Test buyer");
  await page.getByLabel("Phone", { exact: true }).fill("087 123 4567");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "Thanks, we have your message." })).toBeFocused();
});

test("/service: the form is open on its topic, with no message needed", async ({ page }) => {
  await open(page, "/service");
  await expect(page.getByRole("heading", { level: 1, name: "Service" })).toBeVisible();
  await expect(page.getByRole("group", { name: "What does it need?" })).toBeVisible(); // open on load, at the service questions
  await expect(page.getByLabel("Name")).toBeHidden(); // the details come after
  await page.locator("#book").getByText("Service due", { exact: true }).click();
  await expect(page.getByRole("radio", { name: "Service due" })).toBeChecked();
  await next(page);
  await expect(page.getByLabel("Anything else?")).toHaveValue("");
  await page.getByLabel("Name").fill("Test buyer");
  await page.getByLabel("Phone", { exact: true }).fill("087 123 4567");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("heading", { name: "Thanks, we have your message." })).toBeFocused();
  await expect(page.getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
});

test("/service: Call me needs a phone number", async ({ page }) => {
  await open(page, "/service");
  await page.locator("#book").getByText("Warning light", { exact: true }).click();
  await next(page);
  await page.getByLabel("Name").fill("Test buyer");
  await page.getByLabel("Email", { exact: true }).fill("buyer@example.com");
  await page.getByText("Call me", { exact: true }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Add a phone number so we can call or WhatsApp you.")).toBeVisible();
});

test("after a general message the button goes home, not to the stock list", async ({ page }) => {
  await open(page, "/contact");
  await page.getByText("Something else", { exact: true }).click(); // moves on by itself
  await page.getByLabel("How can we help?").fill("Hello");
  await next(page);
  await page.getByLabel("Phone", { exact: true }).fill("087 123 4567");
  await page.getByLabel("Name").fill("Test buyer");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
});

// How it works is one short line, so each form page's form (its first field, or the car search) starts on the first screen (#306).
for (const [w, h] of [[390, 844], [1280, 800]]) {
  test(`at ${w}px the form starts on the first screen of every form page`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    for (const path of ["/find-a-car", "/sell-your-car", "/trade-in", "/test-drive"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: "How it works" }), path).toHaveCount(0);
      const field = page.locator("main form").first().locator("input:visible, [role=combobox]:visible").first();
      const box = (await field.boundingBox())!;
      expect(box.y + box.height, path).toBeLessThanOrEqual(h);
    }
  });
}
