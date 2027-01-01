import { defineConfig, devices } from "@playwright/test";

/**
 * Admin end-to-end test against a local stack (scripts/admin-e2e-stack.ts): throwaway Postgres,
 * stand-in Supabase Auth, built site on 4174. Run `npm run build`, then `npm run e2e:admin`.
 */
const baseURL = "http://127.0.0.1:4174";

export default defineConfig({
  testDir: "tests/e2e-admin",
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 }, browserName: "chromium" } },
    { name: "phone", use: { ...devices["Pixel 7"], browserName: "chromium" } },
  ],
  webServer: { command: "npx tsx scripts/admin-e2e-stack.ts", url: `${baseURL}/admin/login`, reuseExistingServer: false, timeout: 180_000 },
});
