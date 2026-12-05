import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENS = {
  Jobs: "/admin/",
  "New job": "/admin/jobs/new/",
  "Needs details": "/admin/needs-details/",
  Tags: "/admin/needs-details/tags/",
  "My day": "/admin/enquiries/my-day/",
  Board: "/admin/enquiries/",
  List: "/admin/enquiries/list/",
  Numbers: "/admin/enquiries/numbers/",
  Templates: "/admin/enquiries/templates/",
  Newsletter: "/admin/enquiries/newsletter/",
  Bin: "/admin/bin/",
};

for (const [name, path] of Object.entries(SCREENS)) {
  test(`${name} is accessible and fits the screen`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).include(".admin").analyze();
    expect(violations.map((v) => `${v.help}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}
