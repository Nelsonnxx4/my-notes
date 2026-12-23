import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:5186";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : 2,
  timeout: 75_000,
  expect: { timeout: 12_000 },
  globalTimeout: 15 * 60_000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    serviceWorkers: "block",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-webkit", use: { ...devices["iPhone 13"] } },
  ],
  webServer: {
    command: "npm run build -- --outDir node_modules/.cache/playwright-dist && npm run preview -- --outDir node_modules/.cache/playwright-dist --host 127.0.0.1 --port 5186 --strictPort",
    url: baseURL,
    env: { VITE_API_URL: "/api", VITE_GOOGLE_CLIENT_ID: "browser-test-client" },
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
