/**
 * Public pages don't scroll sideways (Backlog I). On 6 December 2026, 130 of 162 pages
 * did on a phone (footer badges) and 111 on a computer (the carousel's "next" arrow),
 * and two had long words that wouldn't wrap. One page for each cause, at both sizes.
 */
import { expect, test } from "@playwright/test";

const PAGES = ["/", "/engineering-services/", "/project/shelter-of-hollows/", "/popup-temporary-structures/"];

// Visitors: no sign-in needed
test.use({ storageState: { cookies: [], origins: [] } });

for (const width of [375, 1280]) {
  test.describe(`${width}px wide`, () => {
    test.use({ viewport: { width, height: 800 } });
    for (const path of PAGES) {
      test(`${path} doesn't scroll sideways`, async ({ page }) => {
        await page.goto(path);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      });
    }
  });
}
