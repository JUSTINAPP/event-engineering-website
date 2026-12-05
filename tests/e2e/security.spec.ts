/** What Vercel's security review found, tried for real on the local database. */
import { expect, test } from "@playwright/test";
import { execSync } from "node:child_process";
import { purgeBin } from "../../lib/admin/purge";
import { addEnquiry, addJob, checkSiteIsLocal, db, tidyUp } from "./local";

test.use({ storageState: { cookies: [], origins: [] } });
test.beforeEach(tidyUp);
test.afterAll(tidyUp);

test("HTML saved straight to a job can't run scripts on its public page", async ({ page, baseURL }) => {
  await checkSiteIsLocal(baseURL!);
  const html = `<p>E2E safe text</p><script>window.ranScript = 1</script><img src="/x.jpg" onerror="window.ranScript = 2"><a href="javascript:window.ranScript = 3">link</a>`;
  const sections = [{ rows: [{ columns: [{ width: 1, blocks: [{ type: "html", html }] }] }] }];
  await addJob("E2E Harmful html", { show_on_website: true, sections });
  await page.goto("/project/e2e-harmful-html/");
  await expect(page.getByText("E2E safe text")).toBeVisible();
  // A link once, plain text once it's cleaned
  await page.getByText("link", { exact: true }).click();
  await page.waitForTimeout(500);
  expect(await page.evaluate("window.ranScript")).toBeUndefined();
  expect(await page.locator("[onerror], script:not([src]):text('ranScript')").count()).toBe(0);
});

test("one visitor can't keep getting upload links from the enquiry form", async ({ page }) => {
  // Start from nothing (the table doesn't exist before the fix)
  await db.from("upload_links").delete().gte("id", 0);
  const files = Array.from({ length: 5 }, (_, i) => ({ name: `plan-${i}.pdf`, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 E2E") }));
  const send = async () => {
    await page.goto("/contact-us/");
    const form = page.locator("form.contact-form");
    await form.getByLabel("Name").fill("E2E Uploads");
    await form.getByLabel("Email").fill("e2e-uploads@example.com");
    await form.getByLabel("Project description").fill("Drawings attached.");
    await form.getByLabel("Drawings").setInputFiles(files);
    await form.getByRole("button", { name: "Send" }).click();
    return form;
  };
  // Three goes with five files each is fine
  for (let n = 0; n < 3; n++) {
    await send();
    await expect(page).toHaveURL(/\/thank-you\//);
  }
  const form = await send();
  await expect(form.getByText(/can't take any more files/)).toBeVisible();
  await db.from("upload_links").delete().gte("id", 0);
});

test("the daily clean-up deletes drawings from forms never sent, and nothing else", async () => {
  const bucket = db.storage.from("enquiry-files");
  const id = crypto.randomUUID();
  const paths = { unsent: `${id}/e2e-unsent.pdf`, sent: `${id}/e2e-sent.pdf`, staff: `staff/${id}/e2e-staff.pdf`, recent: `${crypto.randomUUID()}/e2e-recent.pdf` };
  for (const p of Object.values(paths)) {
    const { error } = await bucket.upload(p, Buffer.from("%PDF-1.4 E2E"), { contentType: "application/pdf", upsert: true });
    if (error) throw error;
  }
  const enquiry = await addEnquiry("E2E Cleanup", { files: [paths.sent] });
  await db.from("enquiry_files").insert({ enquiry_id: enquiry, path: paths.staff, name: "e2e-staff.pdf" });
  // Uploaded two days ago, apart from the recent one
  execSync(`docker exec -i supabase_db_event-engineering psql -U postgres -q -c "update storage.objects set created_at = now() - interval '2 days' where name in ('${paths.unsent}', '${paths.sent}', '${paths.staff}')"`);

  await purgeBin(db);
  const left = async (p: string) => !(await bucket.info(p)).error;
  expect({ unsent: await left(paths.unsent), sent: await left(paths.sent), staff: await left(paths.staff), recent: await left(paths.recent) }).toEqual({
    unsent: false,
    sent: true,
    staff: true,
    recent: true,
  });
  await bucket.remove(Object.values(paths));
});
