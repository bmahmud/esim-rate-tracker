import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests. They run against a built site: `npm run build`, then `npm run e2e`.
 * The site reads real prices, so SUPABASE_DB_URL must be set (.env.local). Set E2E_BASE_URL to
 * test a deployed site instead of starting one.
 */
const port = 4173;
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  reporter: "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], browserName: "chromium" } },
    { name: "desktop", use: { viewport: { width: 1440, height: 900 }, browserName: "chromium" } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: `npx next start -p ${port} -H 127.0.0.1`, url: baseURL, reuseExistingServer: true, timeout: 60_000 },
});
