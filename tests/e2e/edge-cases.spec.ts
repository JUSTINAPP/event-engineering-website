/** Two people at once, bad connections, expired logins and odd input. Each of these once lost someone's work or broke a page. */
import { expect, test, type Browser, type Page } from "@playwright/test";
import { addEnquiry, addJob, checkSiteIsLocal, db, signIn, tidyUp, visit } from "./local";

// Signs in by itself, as two people
test.use({ storageState: { cookies: [], origins: [] } });

let cooper: Page;
let sam: Page;

async function person(browser: Browser, baseURL: string, email: string) {
  const page = await (await browser.newContext({ baseURL })).newPage();
  await signIn(page, email);
  return page;
}

test.beforeAll(async ({ browser, baseURL }) => {
  await checkSiteIsLocal(baseURL!);
  cooper = await person(browser, baseURL!, "cooper@example.com");
  sam = await person(browser, baseURL!, "sam@example.com");
});
test.beforeEach(tidyUp);
test.afterAll(tidyUp);

/** Next.js keeps the last few pages, hidden, so only look at what's showing. */
const title = (page: Page) => page.getByLabel("Title", { exact: true }).filter({ visible: true });
const save = (page: Page) => page.getByRole("button", { name: "Save", exact: true }).filter({ visible: true }).click();
const job = async (id: number) => (await db.from("projects").select("*").eq("id", id).single()).data!;
const enquiry = async (id: string) => (await db.from("form_submissions").select("*").eq("id", id).single()).data!;

// ---------------------------------------------------------------- two people, or two devices

test("saving a job doesn't wipe out what someone else saved while you were editing", async () => {
  const id = await addJob("E2E Both");
  await visit(cooper, `/admin/jobs/${id}/`);
  await db.from("projects").update({ client: "E2E Sam's client" }).eq("id", id);
  await title(cooper).fill("E2E Both, by Cooper");
  await save(cooper);

  const dialog = cooper.getByRole("dialog");
  await expect(dialog).toContainText("changed this job");
  await expect(dialog).toContainText("E2E Sam's client");
  expect((await job(id)).client).toBe("E2E Sam's client");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(title(cooper)).toHaveValue("E2E Both, by Cooper");

  // Cooper can still choose to
  await save(cooper);
  await dialog.getByRole("button", { name: "Save mine anyway" }).click();
  await expect.poll(async () => (await job(id)).title).toBe("E2E Both, by Cooper");
  // And what they save next isn't stopped by their own save
  await title(cooper).fill("E2E Both again");
  await save(cooper);
  await expect.poll(async () => (await job(id)).title).toBe("E2E Both again");
  await expect(dialog).toHaveCount(0);
});

test("filling in a missing detail doesn't replace one someone else just filled in", async () => {
  const id = await addJob("E2E AAA Missing");
  await visit(cooper, "/admin/needs-details/");
  const row = cooper.getByRole("listitem").filter({ has: cooper.getByRole("link", { name: "E2E AAA Missing" }) });
  while (!(await row.count())) await cooper.getByRole("button", { name: /Show \d+ more/ }).click();
  await db.from("projects").update({ client: "E2E Right client" }).eq("id", id);
  await row.getByLabel("Client").fill("E2E Wrong client");
  await row.getByRole("button", { name: "Save", exact: true }).click();
  await expect(row.getByText(/someone else/i)).toBeVisible();
  expect((await job(id)).client).toBe("E2E Right client");
});

test("an old screen can't undo what was done on a phone", async () => {
  const id = await addEnquiry("E2E Phone");
  await visit(cooper, "/admin/enquiries/");
  await db.from("form_submissions").update({ stage: "won", quote_value: 12500 }).eq("id", id);
  await cooper.getByRole("combobox", { name: "Status of E2E Phone" }).selectOption("quoted");
  await cooper.getByRole("button", { name: "Move to Quoted" }).click();
  await expect(cooper.getByText(/changed .*since/i)).toBeVisible();
  expect(await enquiry(id)).toMatchObject({ stage: "won", quote_value: 12500 });
  // The screen has caught up
  await expect(cooper.getByRole("combobox", { name: "Status of E2E Phone" })).toHaveValue("won");
});

test("saving a reply template doesn't wipe out someone else's changes", async () => {
  const { data } = await db.from("reply_templates").insert({ name: "E2E Template", body: "Old" }).select("id").single();
  try {
    await visit(cooper, "/admin/enquiries/templates/");
    const form = cooper.locator("form").filter({ has: cooper.locator('input[value="E2E Template"]') });
    await form.getByLabel("Reply").fill("Cooper's");
    await db.from("reply_templates").update({ body: "Sam's" }).eq("id", data!.id);
    await form.getByRole("button", { name: "Save", exact: true }).click();
    await expect(cooper.getByText(/changed .*since/i)).toBeVisible();
    expect((await db.from("reply_templates").select("body").eq("id", data!.id).single()).data!.body).toBe("Sam's");
    await expect(form.getByLabel("Reply")).toHaveValue("Cooper's");
  } finally {
    await db.from("reply_templates").update({ deleted_at: new Date().toISOString() }).eq("id", data!.id);
    await db.from("reply_templates").delete().eq("id", data!.id);
  }
});

test("restoring an old version doesn't wipe out a change made after the page opened", async () => {
  const id = await addJob("E2E Restore");
  await db.from("projects").update({ title: "E2E Restore 2" }).eq("id", id);
  await visit(cooper, `/admin/history/projects/${id}/`);
  await db.from("projects").update({ client: "E2E Newer" }).eq("id", id);
  await cooper.getByRole("button", { name: "Restore this version" }).last().click();
  await cooper.getByRole("dialog").getByRole("button", { name: "Restore", exact: true }).click();
  await expect(cooper.getByText(/changed .*since/i)).toBeVisible();
  expect((await job(id)).client).toBe("E2E Newer");
});

test("restoring a note says if its enquiry is still in the bin", async () => {
  const id = await addEnquiry("E2E Binned", { deleted_at: new Date().toISOString() });
  await db.from("enquiry_notes").insert({ enquiry_id: id, body: "E2E binned note", deleted_at: new Date().toISOString() });
  await visit(cooper, "/admin/bin/");
  await cooper.getByRole("listitem").filter({ hasText: "E2E binned note" }).getByRole("button", { name: "Restore" }).click();
  await expect(cooper.getByText(/its enquiry is still in the bin/)).toBeVisible();
});

test("undo leaves someone else's newer edit alone", async () => {
  const id = await addJob("E2E Undo");
  await visit(cooper, `/admin/jobs/${id}/`);
  await title(cooper).fill("E2E Undo, by Cooper");
  await save(cooper);
  await expect(cooper.getByRole("button", { name: "Undo" })).toBeVisible();
  await visit(sam, `/admin/jobs/${id}/`);
  await title(sam).fill("E2E Undo, by Sam");
  await save(sam);
  await expect(sam.getByRole("button", { name: "Undo" })).toBeVisible();
  await cooper.getByRole("button", { name: "Undo" }).click();
  await expect(cooper.getByText(/changed again since/)).toBeVisible();
  expect((await job(id)).title).toBe("E2E Undo, by Sam");
});

// ---------------------------------------------------------------- signed out, slow and offline

test("if your login has expired, what you typed stays", async ({ browser, baseURL }) => {
  const page = await person(browser, baseURL!, "cooper@example.com");
  const id = await addJob("E2E Expired");
  await visit(page, `/admin/jobs/${id}/`);
  await title(page).fill("E2E Typed while signed out");
  await page.context().clearCookies();
  await save(page);
  await expect(page.getByText(/signed out/i).first()).toBeVisible();
  await expect(title(page)).toHaveValue("E2E Typed while signed out");

  // Signing in again in another tab is enough
  await signIn(await page.context().newPage(), "cooper@example.com");
  await save(page);
  await expect.poll(async () => (await job(id)).title).toBe("E2E Typed while signed out");
  await page.context().close();
});

test("signing out still works when the login has expired", async ({ browser, baseURL }) => {
  const page = await person(browser, baseURL!, "cooper@example.com");
  await page.context().clearCookies();
  await page.getByRole("button", { name: "More" }).first().click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Staff sign in" })).toBeVisible();
  await page.context().close();
});

test("search says you're signed out, rather than blaming the internet", async ({ browser, baseURL }) => {
  const page = await person(browser, baseURL!, "cooper@example.com");
  await page.context().clearCookies();
  await page.getByRole("searchbox", { name: "Search jobs" }).fill("halo");
  await expect(page.getByText(/^You.ve been signed out/)).toBeVisible();
  await page.context().close();
});

test("offline, a save says so, keeps what you typed, and works once you're back", async () => {
  const id = await addJob("E2E Offline");
  await visit(cooper, `/admin/jobs/${id}/`);
  await title(cooper).fill("E2E Typed offline");
  await cooper.context().setOffline(true);
  await save(cooper);
  await expect(cooper.getByText(/didn.t save/).filter({ visible: true }).first()).toBeVisible();
  await cooper.context().setOffline(false);
  await expect(title(cooper)).toHaveValue("E2E Typed offline");
  await save(cooper);
  await expect.poll(async () => (await job(id)).title).toBe("E2E Typed offline");
});

/** The server saves it, but the connection drops before the browser hears. */
async function loseNextAnswer(page: Page) {
  let lost = false;
  await page.route("**/admin/**", async (route) => {
    if (lost || route.request().method() !== "POST") return route.fallback();
    lost = true;
    await route.fetch();
    await route.abort();
  });
}

test("trying again after the connection drops doesn't add the job twice", async () => {
  await visit(cooper, "/admin/jobs/new/");
  await title(cooper).fill("E2E Once");
  await loseNextAnswer(cooper);
  await save(cooper);
  await expect(cooper.getByText(/didn.t save/).filter({ visible: true }).first()).toBeVisible();
  await save(cooper);
  await expect(cooper).toHaveURL(/\/admin\/jobs\/\d+\//);
  await cooper.unrouteAll({ behavior: "wait" });
  expect((await db.from("projects").select("id").eq("title", "E2E Once")).data).toHaveLength(1);
});

test("a note is added once, however often it's sent", async () => {
  const id = await addEnquiry("E2E Notes");
  const notes = async () => (await db.from("enquiry_notes").select("id").eq("enquiry_id", id)).data!.length;
  await visit(cooper, `/admin/enquiries/${id}/`);
  const note = cooper.getByLabel("Add a note for the team");

  // Pressing the keys again while it's slow
  await cooper.route("**/admin/**", async (route) => {
    if (route.request().method() === "POST") await new Promise((r) => setTimeout(r, 1000));
    await route.fallback();
  });
  await note.fill("E2E rang them");
  await note.press("ControlOrMeta+Enter");
  await note.press("ControlOrMeta+Enter");
  await expect(note).toHaveValue("");
  await cooper.waitForTimeout(2500);
  await cooper.unrouteAll({ behavior: "wait" });
  expect(await notes()).toBe(1);

  await loseNextAnswer(cooper);
  await note.fill("E2E rang again");
  await note.press("ControlOrMeta+Enter");
  await expect(cooper.getByText(/didn.t save/).first()).toBeVisible();
  await note.press("ControlOrMeta+Enter");
  await expect(note).toHaveValue("");
  await cooper.unrouteAll({ behavior: "wait" });
  expect(await notes()).toBe(2);
});

test("leaving with a reply half written asks first", async () => {
  const id = await addEnquiry("E2E Reply");
  await visit(cooper, `/admin/enquiries/${id}/`);
  await cooper.getByLabel("Your reply").fill("Hi, thanks for getting in touch about the");
  await cooper.getByRole("link", { name: "Jobs", exact: true }).first().click();
  await expect(cooper.getByRole("dialog")).toContainText("Leave without saving?");
  await cooper.getByRole("button", { name: "Cancel" }).click();
  await expect(cooper.getByLabel("Your reply")).toHaveValue(/Hi, thanks/);
});

// ---------------------------------------------------------------- odd dates, amounts and text

test("an enquiry with a mistyped year can still become a job", async () => {
  const id = await addEnquiry("E2E Year", { fields: { start_date: "0202-05-01", project_type: "events" } });
  await visit(cooper, `/admin/enquiries/${id}/`);
  await cooper.getByRole("button", { name: "Convert to job" }).click();
  await cooper.getByRole("button", { name: "Make the job" }).click();
  await expect(cooper).toHaveURL(/\/admin\/jobs\/\d+\//);
});

test("a follow-up can't be set for the year 202", async () => {
  const id = await addEnquiry("E2E Follow");
  await visit(cooper, `/admin/enquiries/${id}/`);
  await cooper.getByLabel("Follow up on").fill("0202-05-01");
  await cooper.getByLabel("Follow up on").blur();
  await expect(cooper.getByText(/check the year/i)).toBeVisible();
  expect((await enquiry(id)).follow_up_on).toBeNull();
});

test("losing an enquiry clears its follow-up, so My day stops asking", async () => {
  const id = await addEnquiry("E2E Lost", { stage: "quoted", follow_up_on: "2026-01-05" });
  await visit(cooper, `/admin/enquiries/${id}/`);
  await cooper.getByRole("combobox", { name: "Status of E2E Lost" }).selectOption("lost");
  await cooper.getByRole("dialog").getByRole("button", { name: "Price" }).click();
  await expect.poll(async () => (await enquiry(id)).stage).toBe("lost");
  expect((await enquiry(id)).follow_up_on).toBeNull();
});

test("quotes: $0 and huge amounts are kept, too huge says so", async () => {
  const id = await addEnquiry("E2E Quote");
  await visit(cooper, `/admin/enquiries/${id}/`);
  const quote = cooper.getByLabel("Quote, without GST");
  for (const [typed, saved] of [["$0", 0], ["999,999,999", 999999999]] as const) {
    await quote.fill(typed);
    await quote.blur();
    await expect.poll(async () => (await enquiry(id)).quote_value).toBe(saved);
    await expect(cooper.getByText(saved ? "$999,999,999" : "$0", { exact: true }).first()).toBeVisible();
  }
  await quote.fill("99999999999999");
  await quote.blur();
  await expect(cooper.getByText(/can't be saved|too (big|large)/i)).toBeVisible();
  expect((await enquiry(id)).quote_value).toBe(999999999);
});

test("very long text without spaces doesn't push pages sideways on a phone", async ({ browser, baseURL }) => {
  const page = await (await browser.newContext({ baseURL, viewport: { width: 375, height: 800 } })).newPage();
  await signIn(page, "cooper@example.com");
  const long = "W".repeat(180);
  const id = await addEnquiry(`E2E ${long}`, { message: long.repeat(27), fields: { company: long, phone: "0".repeat(50), location: long } });
  await addJob(`E2E ${long}`, { client: long });
  await db.from("enquiry_notes").insert({ enquiry_id: id, body: long });
  for (const path of ["/admin/", "/admin/enquiries/", "/admin/enquiries/my-day/", "/admin/enquiries/list/", `/admin/enquiries/${id}/`, "/admin/needs-details/", "/admin/bin/"]) {
    await visit(page, path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375);
  }
  await page.context().close();
});

test("a strange character in the address doesn't break the Jobs page", async () => {
  await visit(cooper, "/admin/?q=a%00b");
  await expect(cooper.getByRole("heading", { name: "Jobs", exact: true })).toBeVisible();
});
