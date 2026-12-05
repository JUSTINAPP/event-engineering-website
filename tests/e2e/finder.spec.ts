import { expect, test, devices } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";
import { addJob, checkSiteIsLocal, db, tidyUp } from "./local";

test.beforeAll(async ({ baseURL }) => { await checkSiteIsLocal(baseURL!); });
test.afterEach(async () => {
  const { error } = await db.from("shares").update({ deleted_at: new Date().toISOString() }).like("label", "E2E Finder%");
  if (error) throw error;
  const removed = await db.from("shares").delete().like("label", "E2E Finder%");
  if (removed.error) throw removed.error;
  await tidyUp();
});

for (const device of ["iPhone 13", "Pixel 7"] as const) {
const platform = device === "iPhone 13" ? "iphone" : "android";
test(`finder flow on ${device}: sign-in, selection, privacy, opens and undo`, async ({ browser, baseURL }) => {
  test.setTimeout(120_000);
  const staff = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] }, ...devices[device], viewport: { width: 375, height: 812 } });
  const visitor = await browser.newContext({ baseURL, ...devices[device], storageState: { cookies: [], origins: [] } });
  try {
    const page = await staff.newPage();
    await page.goto("/finder/");
    await expect(page).toHaveURL(/\/admin\/login\//);
    const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email: "cooper@example.com" });
    if (error) throw error;
    await page.goto(`/admin/auth/confirm/?token_hash=${data.properties.hashed_token}`);
    await expect(page).toHaveURL(/\/finder\//);
    const image = { src: "/finder/icon-192.png", alt: "TEST sculpture", width: 192, height: 192 };
    for (let n = 1; n <= 4; n++) await addJob(`E2E Finder sculpture ${n}`, { show_on_website: true, published: true, featured_image: image, excerpt: "A public TEST sculpture.", client: "PRIVATE CLIENT", location: "PRIVATE LOCATION" });
    await addJob("E2E Finder sculpture hidden", { show_on_website: false, published: true });
    await page.getByLabel("Find past projects").fill("E2E Finder sculpture");
    const jobs = page.locator(".finder__job");
    await expect(jobs).toHaveCount(5);
    const response = await page.request.get("/api/search/?q=E2E+Finder+sculpture&max=24");
    expect((await response.json()).jobs.map((j: { title: string }) => j.title).sort()).toEqual((await jobs.locator("strong").allTextContents()).sort());
    await expect(jobs.filter({ hasText: "hidden" })).toBeDisabled();
    for (const n of [1, 2, 3]) await jobs.filter({ hasText: `sculpture ${n}` }).click();
    await expect(jobs.filter({ hasText: "sculpture 4" })).toBeDisabled();
    await page.getByLabel("Who it").fill("E2E Finder private label");
    await page.getByLabel("Note on the page").fill("Here are three TEST projects for your event.");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await mkdir("docs/screenshots/stage-2", { recursive: true });
    await page.evaluate(() => { (document.activeElement as HTMLElement)?.blur(); window.scrollTo(0, 0); });
    await page.screenshot({ path: `docs/screenshots/stage-2/finder-${platform}.png`, fullPage: true });
    await page.getByRole("button", { name: "Make link", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Your link is ready" })).toBeVisible();
    const link = await page.locator(".finder__link a").getAttribute("href");
    expect(link).toBeTruthy();
    const code = new URL(link!).pathname.split("/")[2];
    const opens = async () => {
      const share = await db.from("shares").select("id").eq("code", code).single();
      if (share.error) throw share.error;
      const count = await db.from("share_opens").select("id", { count: "exact", head: true }).eq("share_id", share.data.id);
      if (count.error) throw count.error;
      return count.count;
    };
    const plain = await visitor.request.get(link!);
    expect(plain.status()).toBe(200);
    expect(plain.headers()["x-robots-tag"]).toContain("noindex");
    expect(await opens()).toBe(0);
    await page.goto(link!);
    await expect(page.locator(".share__jobs li")).toHaveCount(3);
    expect(await opens()).toBe(0);
    const client = await visitor.newPage();
    await client.setViewportSize({ width: 375, height: 812 });
    await client.goto(link!);
    await expect(client.locator(".share__jobs li")).toHaveCount(3);
    await expect(client.getByText("Here are three TEST projects for your event.")).toBeVisible();
    await expect(client.locator("body")).not.toContainText("PRIVATE");
    await expect(client.locator("body")).not.toContainText("E2E Finder private label");
    await expect.poll(opens).toBe(1);
    expect(await client.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page: client }).analyze()).violations).toEqual([]);
    await client.screenshot({ path: `docs/screenshots/stage-2/share-${platform}.png`, fullPage: true });
    expect(await (await client.request.get("/sitemap.xml")).text()).not.toContain("/share/");
    await page.goto("/finder/");
    await expect(page.getByText(/Opened once/)).toBeVisible();
    const manifestPath = await page.locator('link[rel="manifest"]').getAttribute("href");
    const manifest = await (await page.request.get(manifestPath!)).json();
    expect(manifest.start_url).toBe("/finder/");
    expect(manifest.display).toBe("standalone");
    for (const size of ["192x192", "512x512"]) {
      const icon = manifest.icons.find((i: { sizes: string }) => i.sizes === size);
      expect((await page.request.get(icon.src)).status()).toBe(200);
    }
    await page.getByRole("button", { name: "Withdraw", exact: true }).click();
    await page.getByRole("button", { name: "Withdraw link", exact: true }).click();
    await expect.poll(async () => (await visitor.request.get(link!)).status()).toBe(404);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(async () => (await visitor.request.get(link!)).status()).toBe(200);
    expect((await visitor.request.get("/share/00000000000000000000000000000000/")).status()).toBe(404);
  } finally {
    await staff.close();
    await visitor.close();
  }
});
}
