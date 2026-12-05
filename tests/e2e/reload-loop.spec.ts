/**
 * Pages load once and stay put. Pages that kept reloading have happened twice: a
 * blocked dev connection (allowedDevOrigins in next.config.ts), and a restored
 * `next dev` compile cache that made /admin reload many times a second after the
 * sign-in link (tests/dev-cache.test.ts guards that one). This can't recreate the
 * second: it needs the sign-in link to be the first page after a restart, and
 * Playwright always opens /admin/login/ first to check the server is up.
 */
import { expect, test, type Page } from "@playwright/test";
import { db } from "./local";

const SETTLE_MS = 3000;

/** Counts page loads and Suspense errors until the page has had time to settle. */
async function settle(page: Page, go: () => Promise<unknown>) {
  let loads = 0;
  const errors: string[] = [];
  page.on("load", () => loads++);
  page.on("pageerror", (e) => errors.push(e.message));
  await go();
  await page.waitForTimeout(SETTLE_MS);
  return { loads, suspense: errors.filter((e) => e.includes("could not finish this Suspense boundary")) };
}

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("the sign-in link opens /admin once, without reloading", async ({ page }) => {
    const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email: "cooper@example.com" });
    if (error) throw error;
    const result = await settle(page, () => page.goto(`/admin/auth/confirm/?token_hash=${data.properties.hashed_token}`));
    expect(new URL(page.url()).pathname).toBe("/admin/");
    expect(result).toEqual({ loads: 1, suspense: [] });
  });
});

for (const path of ["/admin/", "/admin/login/", "/"]) {
  test(`${path} loads once, without reloading`, async ({ page }) => {
    expect(await settle(page, () => page.goto(path))).toEqual({ loads: 1, suspense: [] });
  });
}
