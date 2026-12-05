/** The local database, for making and removing test records. Everything it touches starts with "E2E". */
import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { execSync } from "node:child_process";

const status = execSync("npx supabase status -o env", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const setting = (name: string) => new RegExp(`^${name}="?(.*?)"?$`, "m").exec(status)?.[1] ?? "";
const url = setting("API_URL");
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) throw new Error(`Expected a local Supabase, not ${url}`);

export const db = createClient(url, setting("SECRET_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });

const check = ({ error }: { error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
};

export async function addJob(title: string, more: object = {}): Promise<number> {
  const slug = title.toLowerCase().replace(/\W+/g, "-");
  const { data, error } = await db.from("projects").insert({ slug, path: `/project/${slug}/`, title, ...more }).select("id").single();
  if (error) throw new Error(error.message);
  return data.id;
}

export async function addEnquiry(name: string, more: object = {}): Promise<string> {
  const row = { form: "contact", name, email: "e2e@example.com", message: "A test message.", fields: { project_type: "events", location: "Carriageworks, Eveleigh NSW" }, ...more };
  const { data, error } = await db.from("form_submissions").insert(row).select("id").single();
  if (error) throw new Error(error.message);
  return data.id;
}

/** Records have to go in the bin before they can be deleted. */
export async function tidyUp() {
  const deleted_at = new Date().toISOString();
  for (const [table, column] of [["form_submissions", "name"], ["projects", "title"]]) {
    check(await db.from(table).update({ deleted_at }).like(column, "E2E %"));
    check(await db.from(table).delete().like(column, "E2E %"));
  }
}

/** Stops if the site is using any other database: only a site on the local one can see a job that's just been added to it. */
export async function checkSiteIsLocal(baseURL: string) {
  const id = `${Date.now()}`;
  await addJob(`E2E check ${id}`, { show_on_website: true });
  const page = await fetch(`${baseURL}/project/e2e-check-${id}/`);
  await tidyUp();
  if (page.status !== 200) throw new Error("This site isn't using the local database. Stop it, then run `npm run dev:local`.");
}

const INBOX = "http://127.0.0.1:54324/api/v1";

/** The link in the latest email to someone. Nothing is really sent: local emails wait here. */
export async function emailedLink(to: string, since: Date): Promise<string | undefined> {
  const { messages } = await (await fetch(`${INBOX}/search?query=${encodeURIComponent(`to:${to}`)}`)).json();
  const latest = messages.find((m: { Created: string }) => new Date(m.Created) >= since);
  if (!latest) return undefined;
  const { HTML } = await (await fetch(`${INBOX}/message/${latest.ID}`)).json();
  return /href="([^"]+)"/.exec(HTML)?.[1].replaceAll("&amp;", "&");
}

/** Sign in without an email. `npm run dev:local` gives cooper@ and sam@example.com a login. */
export async function signIn(page: Page, email: string) {
  const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw error;
  await page.goto(`/admin/auth/confirm/?token_hash=${data.properties.hashed_token}`);
  await expect(page.getByRole("heading", { name: "Jobs", exact: true })).toBeVisible();
}

/** Go to a page, and wait until React has taken over everything on it. Before that, clicks and keys do nothing. */
export async function visit(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForFunction(() => [...document.querySelectorAll(".admin :is(button, input:not([type=hidden]), select)")].every((el) => Object.keys(el).some((k) => k.startsWith("__reactProps"))));
}
