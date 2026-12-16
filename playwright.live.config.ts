import { defineConfig, devices } from "@playwright/test";

const liveUrl = process.env.LIVE_URL || "https://inkludly.de";

export default defineConfig({
  testDir: "./e2e/live",
  timeout: 60_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 1,
  reporter: [["list"]],
  use: {
    baseURL: liveUrl,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
  },
});
