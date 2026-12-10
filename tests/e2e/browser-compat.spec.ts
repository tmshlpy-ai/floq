import { test, expect } from "@playwright/test";

const APP_BASE_PATH = (process.env.NEXT_BASE_PATH || "/floq/smart-test").replace(/\/$/, "");

test("browser compatibility: public homepage and primary navigation", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("./");
  await expect(page.getByRole("heading", { name: /كل خطوة في تعلّمك/ })).toBeVisible();
  await page.getByRole("link", { name: /دخول كطالب/ }).first().click();
  await expect(page).toHaveURL(/\/student\//);
  expect(errors).toEqual([]);
});

test("browser compatibility: PWA manifest and service worker", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", /manifest\.webmanifest/);
  await page.waitForFunction(async (basePath) => Boolean(await navigator.serviceWorker.getRegistration(basePath + "/")), APP_BASE_PATH, { timeout: 15000 });
});
