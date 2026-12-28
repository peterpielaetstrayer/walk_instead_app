import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    ...(process.env.WALK_WEBKIT ? devices["iPhone 14"] : devices["Desktop Chrome"]),
    launchOptions: process.env.WALK_WEBKIT
      ? { executablePath: process.env.WALK_WEBKIT_PATH }
      : process.env.WALK_CHROMIUM_PATH
        ? { executablePath: process.env.WALK_CHROMIUM_PATH, args: ["--disable-gpu"] }
        : {},
    baseURL: "http://127.0.0.1:3000",
    // Verify the app's client navigation without a previously installed PWA
    // injecting cached assets. Offline/cache behavior needs a separate test.
    serviceWorkers: "block",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run start -- -H 127.0.0.1 -p 3000",
    url: "http://127.0.0.1:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
