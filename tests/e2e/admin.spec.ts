import { expect, test, type Page } from "@playwright/test";
import { addEnquiry, addJob, tidyUp } from "./local";

test.beforeEach(tidyUp);
test.afterAll(tidyUp);

/** Go to a page, and wait until React has taken over everything on it. Before that, clicks and keys do nothing. */
async function visit(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForFunction(() => [...document.querySelectorAll(".admin :is(button, input:not([type=hidden]), select)")].every((el) => Object.keys(el).some((k) => k.startsWith("__reactProps"))));
}

/** Next.js keeps the last few pages, hidden, so only look at what's showing. */
const title = (page: Page) => page.getByLabel("Title", { exact: true }).filter({ visible: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, level: 1 });

test("edit a job, then undo", async ({ page }) => {
  const id = await addJob("E2E Lantern");
  await visit(page, `/admin/jobs/${id}/`);
  await title(page).fill("E2E Giant lantern");
  await expect(page.getByText("Not saved yet")).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(heading(page, "E2E Giant lantern")).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(heading(page, "E2E Lantern")).toBeVisible();
  await page.reload();
  await expect(title(page)).toHaveValue("E2E Lantern");
});

test("going Back with unsaved changes asks first", async ({ page }) => {
  const id = await addJob("E2E Unsaved");
  await visit(page, "/admin/?q=E2E");
  await page.getByRole("link", { name: /E2E Unsaved/ }).click();
  await title(page).fill("E2E Changed");
  await page.goBack({ timeout: 2000 }).catch(() => {});
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await expect(page).toHaveURL(`/admin/jobs/${id}/`);
  await expect(title(page)).toHaveValue("E2E Changed");
});

test("put a job in the bin, then restore it", async ({ page }) => {
  const id = await addJob("E2E Bin me");
  await visit(page, `/admin/jobs/${id}/`);
  await page.getByRole("button", { name: "Move to bin" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Move to bin" }).click();
  await expect(page.getByText("This job is in the bin")).toBeVisible();

  await visit(page, "/admin/bin/");
  const row = page.getByRole("listitem").filter({ hasText: "E2E Bin me" });
  await row.getByRole("button", { name: "Restore" }).click();
  await expect(row).toHaveCount(0);
  await visit(page, `/admin/jobs/${id}/`);
  await expect(title(page)).toHaveValue("E2E Bin me");
});

test("search for a job, and for an enquiry from anywhere", async ({ page }) => {
  await addJob("E2E Zeppelin hoist", { client: "E2E Airships" });
  const enquiry = await addEnquiry("E2E Zelda");
  await visit(page, "/admin/");
  await page.getByRole("searchbox", { name: "Search jobs" }).fill("zeppelin");
  await expect(page.getByText("1 job", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /E2E Zeppelin hoist/ })).toBeVisible();
  await page.getByRole("searchbox", { name: "Search jobs" }).fill("zzqqzz");
  await expect(page.getByText("No jobs match “zzqqzz”")).toBeVisible();

  await visit(page, "/admin/bin/");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("dialog").getByRole("searchbox").fill("E2E Zelda");
  await page.getByRole("dialog").getByRole("link", { name: /E2E Zelda/ }).click();
  await expect(page).toHaveURL(`/admin/enquiries/${enquiry}/`);
});

test("move an enquiry through the pipeline", async ({ page }) => {
  await addEnquiry("E2E Pip");
  // Tall enough that nothing scrolls mid-drag, which would pick up a different card
  await page.setViewportSize({ width: 1440, height: 3000 });
  await visit(page, "/admin/enquiries/");
  const column = (name: string) => page.getByRole("region", { name, exact: true });
  const card = (name: string) => column(name).getByRole("listitem").filter({ has: page.getByRole("link", { name: "E2E Pip" }) });
  const status = page.getByRole("combobox", { name: "Status of E2E Pip" });

  await card("New").dragTo(column("Contacted"), { targetPosition: { x: 60, y: 20 } });
  await expect(page.getByText(/Moved E2E Pip to Contacted/)).toBeVisible();
  await expect(card("Contacted")).toBeVisible();

  await status.selectOption("quoted");
  await page.getByLabel("Amount, without GST").fill("$12,500");
  await page.getByRole("button", { name: "Move to Quoted" }).click();
  await expect(page.getByText(/Moved E2E Pip to Quoted/)).toBeVisible();

  await status.selectOption("won");
  await expect(page.getByText(/Moved E2E Pip to Won/)).toBeVisible();
  await page.reload();
  await expect(card("Won")).toContainText("$12,500");
});

test("convert an enquiry to a job", async ({ page }) => {
  const enquiry = await addEnquiry("E2E Connie");
  await visit(page, `/admin/enquiries/${enquiry}/`);
  await page.getByRole("button", { name: "Convert to job" }).click();
  await page.getByRole("button", { name: "Make the job" }).click();
  await expect(page).toHaveURL(/\/admin\/jobs\/\d+\//);
  await expect(title(page)).toHaveValue(/E2E Connie/);
  await expect(page.getByRole("switch", { name: "Show on website" })).not.toBeChecked();

  await page.getByRole("link", { name: "E2E Connie’s enquiry" }).click();
  await expect(page.getByRole("combobox", { name: "Status of E2E Connie" })).toHaveValue("won");
});

test("? shows the keyboard shortcuts on any screen", async ({ page }) => {
  for (const path of ["/admin/", "/admin/enquiries/", "/admin/bin/"]) {
    await visit(page, path);
    await page.keyboard.press("?");
    await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});
