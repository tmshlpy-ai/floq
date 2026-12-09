import { defineConfig, devices } from "@playwright/test";
const appBasePath = (process.env.NEXT_BASE_PATH || "/floq/smart-test").replace(/\/$/, "");
const common = { baseURL: `http://127.0.0.1:4173${appBasePath}/`, trace: "retain-on-failure" as const };
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  workers: process.env.CI ? 3 : undefined,
  timeout: 45000,
  globalTimeout: process.env.CI ? 25 * 60 * 1000 : 0,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], ...common } },
    { name: "firefox", use: { ...devices["Desktop Firefox"], ...common } },
    { name: "webkit", use: { ...devices["Desktop Safari"], ...common } },
    { name: "edge", testMatch: "**/browser-compat.spec.ts", use: { ...devices["Desktop Edge"], ...common, channel: "msedge" } },
    { name: "mobile-chromium", testMatch: "**/mobile.spec.ts", use: { ...devices["Pixel 7"], ...common } },
    { name: "mobile-webkit", testMatch: "**/mobile.spec.ts", use: { ...devices["iPhone 13"], ...common } },
  ],
  webServer: { command: "node scripts/serve-static.mjs", url: `http://127.0.0.1:4173${appBasePath}/`, reuseExistingServer: !process.env.CI, timeout: 30000 },
});
