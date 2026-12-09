import { test, expect } from "@playwright/test";

for (const width of [320, 360, 390, 430, 768]) {
  test(`homepage mobile layout has no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("./");
    await expect(page.getByRole("heading", { name: /تعلّم بوضوح/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

for (const route of ["student/", "teacher/", "parent/", "admin/", "resources/", "schools/"]) {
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


test("PWA manifest exposes standalone install metadata and both required icon sizes", async ({ page }) => {
  await page.goto("./");
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(manifestHref).toContain("manifest.webmanifest");
  const manifestResponse = await page.request.get(manifestHref!);
  expect(manifestResponse.ok()).toBeTruthy();
  const manifest = await manifestResponse.json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toContain("/floq/");
  expect(manifest.scope).toContain("/floq/");
  expect(manifest.icons.some((icon: { sizes: string }) => icon.sizes === "192x192")).toBeTruthy();
  expect(manifest.icons.some((icon: { sizes: string }) => icon.sizes === "512x512")).toBeTruthy();
});

test("service worker registers for the GitHub Pages application scope", async ({ page }) => {
  await page.goto("./");
  await page.waitForFunction(async () => Boolean(await navigator.serviceWorker?.getRegistration("/floq/")), null, { timeout: 15000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  const registration = await page.evaluate(async () => {
    const existing = await navigator.serviceWorker.getRegistration("/floq/");
    return existing ? { scope: existing.scope, active: Boolean(existing.active) } : null;
  });
  expect(registration).not.toBeNull();
  expect(registration!.scope).toContain("/floq/");
});


test("offline navigation shows the cached Arabic offline fallback", async ({ page, context, browserName }) => {
  test.skip(
    browserName === "firefox",
    "Playwright Firefox offline emulation does not reliably dispatch service-worker navigation requests; Firefox offline behavior remains a manual device check."
  );
  await page.goto("./");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(async () => Boolean(await caches.match("/floq/offline.html")), null, { timeout: 15000 });
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 15000 });
  await context.setOffline(true);
  try {
    await page.goto("student/");
    await expect(page.getByRole("heading", { name: "أنت غير متصل بالإنترنت" })).toBeVisible();
    await expect(page.getByText(/لا يمكنك تسجيل الدخول أو بدء اختبار جديد دون اتصال/)).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
