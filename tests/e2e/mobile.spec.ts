import { test, expect } from "@playwright/test";

for (const width of [320, 360, 390, 430, 768]) {
  test(`homepage mobile layout has no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("./");
    await expect(page.getByRole("heading", { name: /تعلّم بوضوح/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

for (const route of ["student/", "teacher/", "resources/", "schools/"]) {
  test(`mobile route ${route} stays inside the viewport`, async ({ page }) => {
    await page.goto(route);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("mobile install control stays reachable and does not cover the primary action", async ({ page }) => {
  await page.goto("./");
  const install = page.locator(".pwa-install-wrap");
  await expect(install).toBeVisible();
  const box = await install.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  const theme = await page.locator(".appearance-toggle").boundingBox();
  expect(theme).not.toBeNull();
  const overlaps = box!.x < theme!.x + theme!.width && box!.x + box!.width > theme!.x && box!.y < theme!.y + theme!.height && box!.y + box!.height > theme!.y;
  expect(overlaps).toBe(false);
});
