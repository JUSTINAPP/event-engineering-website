import { defineConfig, devices } from "@playwright/test";

const url = `http://localhost:${process.env.PORT ?? "3000"}`;

/**
 * Tests /admin in a real browser, on the local database only: npm run test:e2e
 * Uses `npm run dev:local` if it's already running, and starts it if not.
 */
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: "list",
  use: { baseURL: url, trace: "retain-on-failure" },
  webServer: { command: "npm run dev:local", url: `${url}/admin/login/`, reuseExistingServer: true, timeout: 600_000 },
  projects: [
    { name: "sign in", testMatch: "sign-in.setup.ts" },
    { name: "computer", testMatch: "*.spec.ts", dependencies: ["sign in"], use: { ...devices["Desktop Chrome"], storageState: "test-results/signed-in.json" } },
    { name: "phone", testMatch: "screens.spec.ts", dependencies: ["sign in"], use: { ...devices["Pixel 7"], storageState: "test-results/signed-in.json" } },
  ],
});
