import { expect, test } from "@playwright/test";
import { unfold } from "./open";

test("/reviews is gone for good: it moves to the home page's reviews", async ({ page, request }) => {
  const res = await request.get("/reviews", { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers().location).toBe("/#reviews");
  await page.goto("/reviews");
  await expect(page).toHaveURL(/\/#reviews$/);
  await expect(page.getByRole("heading", { name: "What customers say" })).toBeInViewport();
});

test("the Questions page answers from what the site says, one press opens an answer", async ({ page }) => {
  await page.goto("/faq");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Questions");
  const q = page.getByText("Does a used car come with a warranty?");
  await q.click();
  await expect(page.getByText(/12 month warranty: covers the engine and gearbox/)).toBeVisible();
  await page.getByText("Can I buy a car on finance?").click();
  await expect(page.getByText(/subject to status/)).toBeVisible();
  expect(await page.evaluate(() => document.body.innerText.includes("—"))).toBe(false); // no em dashes on the site
});

test("Questions is in the footer, Reviews is not (#307), and the page holds at 320px", async ({ page }) => {
  await page.goto("/");
  const footer = await unfold(page.locator("footer"));
  await expect(footer.getByRole("link", { name: "Reviews" })).toHaveCount(0);
  await expect(footer.getByRole("link", { name: "Questions" })).toHaveAttribute("href", "/faq");
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of ["/faq"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  }
});
