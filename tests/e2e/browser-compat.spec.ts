import { test, expect } from "@playwright/test";

test("browser compatibility: public homepage and primary navigation", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("./");
  await expect(page.getByRole("heading", { name: /تعلّم بوضوح/ })).toBeVisible();
  await page.getByRole("link", { name: /ابدأ رحلتك التعليمية/ }).click();
  await expect(page).toHaveURL(/\/student\//);
  expect(errors).toEqual([]);
});

test("browser compatibility: PWA manifest and service worker", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", /manifest\.webmanifest/);
  await page.waitForFunction(async () => Boolean(await navigator.serviceWorker.getRegistration("/floq/")), null, { timeout: 15000 });
});
