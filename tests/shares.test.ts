/** Project Finder shares (20261206000001_shares.sql, docs/stage-2.md):  npm test */
import type { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { before, test } from "node:test";
import { as, testDb } from "./db";

const COOPER = { user: "00000000-0000-4000-8000-000000000001" };
// Signed in, but not staff
const STRANGER = { user: "00000000-0000-4000-8000-000000000002" };

let db: PGlite;
const jobs: Record<"a" | "b" | "c" | "d" | "hidden" | "draft", number> = { a: 0, b: 0, c: 0, d: 0, hidden: 0, draft: 0 };

const addJob = async (slug: string, more = "") =>
  (await as<{ id: number }>(db, "owner", `insert into projects (slug, path, title, excerpt, featured_image, show_on_website, client, location${more ? ", " + more.split("=")[0] : ""})
    values ($1, $2, $3, 'A TEST job.', '{"src": "https://example.com/a.jpg", "alt": "TEST"}', true, 'TEST Private Client', 'TEST Secret Place'${more ? ", " + more.split("=")[1] : ""}) returning id`,
    [slug, `/project/${slug}/`, `TEST ${slug}`]))[0].id;

const share = (who: Parameters<typeof as>[1], ids: number[], request = randomUUID(), note = "TEST note") =>
  as<{ code: string }>(db, who, "select create_share($1, 'TEST Sarah', $2, $3) as code", [request, note, ids]).then((r) => r[0].code);
const page = async (code: string, who: Parameters<typeof as>[1] = "anon") =>
  (await as<{ p: { note: string; jobs: Record<string, unknown>[] } | null }>(db, who, "select share_page($1) as p", [code]))[0].p;
const opens = async (code: string) =>
  (await as<{ n: number }>(db, "owner", "select count(*)::int as n from share_opens o join shares s on s.id = o.share_id where s.code = $1", [code]))[0].n;

before(async () => {
  db = await testDb();
  await db.exec(`
    insert into auth.users values ('${COOPER.user}', 'cooper@example.com'), ('${STRANGER.user}', 'stranger@example.com');
    insert into staff (user_id, name) values ('${COOPER.user}', 'Cooper');`);
  for (const k of ["a", "b", "c", "d"] as const) jobs[k] = await addJob(`share-${k}`);
  jobs.hidden = await addJob("share-hidden");
  await as(db, "owner", "update projects set show_on_website = false where id = $1", [jobs.hidden]);
  jobs.draft = await addJob("share-draft");
  await as(db, "owner", "update projects set published = false where id = $1", [jobs.draft]);
});

test("a share is 1 to 3 different jobs, all on the website", async () => {
  const code = await share(COOPER, [jobs.a, jobs.b, jobs.c]);
  assert.match(code, /^[0-9a-f]{32}$/);
  await assert.rejects(share(COOPER, [jobs.a, jobs.b, jobs.c, jobs.d]), /Pick 1 to 3/);
  await assert.rejects(share(COOPER, []), /Pick 1 to 3/);
  await assert.rejects(share(COOPER, [jobs.a, jobs.a]), /Pick 1 to 3 different/);
  await assert.rejects(share(COOPER, [jobs.a, jobs.hidden]), /Only jobs on the website/);
  await assert.rejects(share(COOPER, [jobs.draft]), /Only jobs on the website/);
  await assert.rejects(share(COOPER, [jobs.a, 999999999]), /Only jobs on the website/);
  assert.match(await share(COOPER, [jobs.d]), /^[0-9a-f]{32}$/, "one strong match is allowed");
});

test("making a share twice with the same request id makes one share", async () => {
  const request = randomUUID();
  const first = await share(COOPER, [jobs.a], request);
  // A retry, even with a different note, returns the first share
  assert.equal(await share(COOPER, [jobs.b], request, "TEST changed"), first);
  const [{ n }] = await as<{ n: number }>(db, "owner", "select count(*)::int as n from shares where request_id = $1", [request]);
  assert.equal(n, 1);
});

test("the share page shows the note and only what the jobs' public pages show", async () => {
  const code = await share(COOPER, [jobs.b, jobs.a], undefined, "  TEST Here are two like yours.  ");
  const p = await page(code);
  assert.equal(p?.note, "TEST Here are two like yours.");
  assert.deepEqual(p?.jobs.map((j) => j.title), ["TEST share-b", "TEST share-a"], "in the order picked");
  assert.deepEqual(Object.keys(p!.jobs[0]).sort(), ["excerpt", "image", "path", "title"]);
  assert.equal(p?.jobs[0].path, "/project/share-b/");
  const text = JSON.stringify(p);
  for (const secret of ["Private Client", "Secret Place", "TEST Sarah", "request", "created_by"]) assert.ok(!text.includes(secret), secret);
});

test("withdrawn or made-up codes show nothing; restoring brings the page back", async () => {
  const code = await share(COOPER, [jobs.a]);
  assert.equal(await page("0".repeat(32)), null);
  assert.equal(await page("not a code"), null);
  const [{ id }] = await as<{ id: number }>(db, COOPER, "update shares set deleted_at = now() where code = $1 returning id", [code]);
  assert.equal(await page(code), null);
  assert.equal((await as<{ ok: boolean }>(db, "anon", "select record_share_open($1) as ok", [code]))[0].ok, false, "a withdrawn link isn't counted");
  // Withdrawing shows in History, and Undo restores it
  const log = await as<{ id: number; action: string }>(db, COOPER, "select id, action from audit_log where table_name = 'shares' and row_id = $1 order by id", [String(id)]);
  assert.deepEqual(log.map((l) => l.action), ["add", "bin"]);
  assert.equal((await as<{ ok: boolean }>(db, COOPER, "select restore_version($1, true) as ok", [log[1].id]))[0].ok, true);
  assert.equal((await page(code))?.jobs.length, 1);
});

test("a job taken off the website disappears from shares that have it", async () => {
  const job = await addJob("share-later-hidden");
  const code = await share(COOPER, [jobs.a, job]);
  assert.equal((await page(code))?.jobs.length, 2);
  await as(db, "owner", "update projects set show_on_website = false where id = $1", [job]);
  assert.deepEqual((await page(code))?.jobs.map((j) => j.title), ["TEST share-a"]);
  await as(db, "owner", "update projects set show_on_website = true, deleted_at = now() where id = $1", [job]);
  assert.deepEqual((await page(code))?.jobs.map((j) => j.title), ["TEST share-a"], "binned jobs too");
  await as(db, "owner", "update projects set show_on_website = false where id = $1", [jobs.a]);
  assert.deepEqual((await page(code))?.jobs, [], "the page says they're no longer available");
  await as(db, "owner", "update projects set show_on_website = true where id = $1", [jobs.a]);
});

test("opens: visitors count, staff don't, and the finder lists them", async () => {
  const code = await share(COOPER, [jobs.c]);
  assert.equal((await as<{ ok: boolean }>(db, "anon", "select record_share_open($1) as ok", [code]))[0].ok, true);
  await as(db, "anon", "select record_share_open($1)", [code]);
  await as(db, STRANGER, "select record_share_open($1)", [code]);
  assert.equal((await as<{ ok: boolean }>(db, COOPER, "select record_share_open($1) as ok", [code]))[0].ok, false, "staff looking at their own link");
  assert.equal(await opens(code), 3);
  assert.equal((await as<{ ok: boolean }>(db, "anon", "select record_share_open($1) as ok", ["0".repeat(32)]))[0].ok, false);

  const list = await as<{ code: string; label: string; jobs: string[]; opens: number; last_opened_at: Date; created_by: string }>(db, COOPER, "select * from list_shares()");
  const row = list.find((r) => r.code === code)!;
  assert.deepEqual([row.label, row.jobs, row.opens, row.created_by], ["TEST Sarah", ["TEST share-c"], 3, "Cooper"]);
  assert.ok(row.last_opened_at instanceof Date);
  assert.equal((await as(db, STRANGER, "select * from list_shares()")).length, 0, "not staff: nothing");
});

test("visitors and non-staff can't read, make or change shares", async () => {
  await share(COOPER, [jobs.a]);
  for (const table of ["shares", "share_opens"]) {
    await assert.rejects(as(db, "anon", `select * from ${table}`), /permission denied/, table);
    assert.equal((await as(db, STRANGER, `select * from ${table}`)).length, 0, table);
  }
  await assert.rejects(share("anon", [jobs.a]), /permission denied/);
  await assert.rejects(share(STRANGER, [jobs.a]), /Staff only/);
  await assert.rejects(as(db, "anon", "select * from list_shares()"), /permission denied/);
  // Staff only withdraw: the jobs, note and code can't be changed, and nobody inserts directly
  await assert.rejects(as(db, COOPER, "update shares set note = 'TEST changed'"), /permission denied/);
  await assert.rejects(as(db, COOPER, "update shares set job_ids = $1", [[jobs.hidden]]), /permission denied/);
  await assert.rejects(as(db, COOPER, "insert into shares (request_id, job_ids) values ($1, $2)", [randomUUID(), [jobs.hidden]]), /permission denied/);
  await assert.rejects(as(db, "anon", "insert into share_opens (share_id) select id from shares limit 1"), /permission denied/);
});

test("deleting a share for good takes its opens with it", async () => {
  const code = await share(COOPER, [jobs.a]);
  await as(db, "anon", "select record_share_open($1)", [code]);
  await as(db, COOPER, "update shares set deleted_at = now() where code = $1", [code]);
  await as(db, "service_role", "delete from shares where code = $1", [code]);
  assert.equal(await opens(code), 0);
});
