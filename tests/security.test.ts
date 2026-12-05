/** Tests for what Vercel's security review found (20261205000009_security_fixes.sql):  npm test */
import type { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { safeHtml } from "../lib/content/safe-html";
import { as, testDb } from "./db";

const COOPER = { user: "00000000-0000-4000-8000-000000000001" };

let db: PGlite;
const addEnquiry = async (files: string[] = []) =>
  (await as<{ id: string }>(db, "service_role", "insert into form_submissions (form, name, email, message, files) values ('contact', 'TEST', 'a@example.com', 'Hi', $1) returning id", [files]))[0].id;
const binnedAt = async (id: string) => (await as<{ at: Date }>(db, COOPER, "select deleted_at as at from form_submissions where id = $1", [id]))[0].at;

before(async () => {
  db = await testDb();
  await db.exec(`insert into auth.users values ('${COOPER.user}', 'cooper@example.com'); insert into staff (user_id, name) values ('${COOPER.user}', 'Cooper');`);
});

// ---------------------------------------------------------------- bin dates

test("staff can't backdate the bin to have something deleted for good early", async () => {
  const id = await addEnquiry();
  await assert.rejects(as(db, COOPER, "update form_submissions set deleted_at = '2000-01-01' where id = $1", [id]), /binned date can't be set/);
  assert.equal(await binnedAt(id), null);
  // Binned now is fine, and the database says when
  await as(db, COOPER, "update form_submissions set deleted_at = now() - interval '10 seconds' where id = $1", [id]);
  const at = await binnedAt(id);
  assert.ok(Math.abs(at.getTime() - Date.now()) < 5000);
  // And once it's in the bin, its date stays
  await assert.rejects(as(db, COOPER, "update form_submissions set deleted_at = '2000-01-01' where id = $1", [id]), /can't be changed/);
  await assert.rejects(as(db, "service_role", "update form_submissions set deleted_at = '2000-01-01' where id = $1", [id]), /can't be changed/);
  // Binning it again keeps when it first went in
  await as(db, COOPER, "update form_submissions set deleted_at = now() + interval '1 minute' where id = $1", [id]);
  assert.equal((await binnedAt(id)).getTime(), at.getTime());
  for (const table of ["projects", "media", "enquiry_notes", "enquiry_files", "reply_templates", "saved_filters"]) {
    const [{ n }] = await as<{ n: number }>(db, "owner", "select count(*)::int as n from pg_trigger where tgrelid = $1::regclass and tgname = 'stamp_bin'", [`public.${table}`]);
    assert.equal(n, 1, table);
  }
});

test("restoring a version from the bin gives it a fresh 30 days", async () => {
  const id = await addEnquiry();
  await as(db, COOPER, "update form_submissions set deleted_at = now() where id = $1", [id]);
  await as(db, COOPER, "update form_submissions set deleted_at = null where id = $1", [id]);
  const [{ id: change }] = await as<{ id: number }>(db, COOPER, "select id from audit_log where row_id = $1 order by id desc limit 1", [id]);
  // Undo taking it out of the bin
  assert.equal((await as<{ ok: boolean }>(db, COOPER, "select restore_version($1, true) as ok", [change]))[0].ok, true);
  assert.ok(Math.abs((await binnedAt(id)).getTime() - Date.now()) < 5000);
});

// ---------------------------------------------------------------- uploads

test("each visitor, and everyone together, gets a limited number of upload links", async () => {
  const allow = async (visitor: string, files: number) =>
    (await as<{ ok: boolean }>(db, "service_role", "select allow_uploads($1, $2, 15, 20) as ok", [visitor, files]))[0].ok;
  assert.deepEqual([await allow("a", 5), await allow("a", 5), await allow("a", 5), await allow("a", 1)], [true, true, true, false]);
  assert.deepEqual([await allow("b", 5), await allow("c", 1)], [true, false]);
  for (const who of ["anon", COOPER] as const) await assert.rejects(as(db, who, "select allow_uploads('x', 1, 15, 20)"), /permission denied/);
  await assert.rejects(as(db, "anon", "select * from upload_links"), /permission denied/);
});

test("drawings from forms never sent are found for the clean-up, and nothing else is", async () => {
  await db.exec(`
    insert into storage.objects (bucket_id, name, created_at) values
      ('enquiry-files', 'u1/never-sent.pdf', now() - interval '2 days'),
      ('enquiry-files', 'u2/sent.pdf', now() - interval '2 days'),
      ('enquiry-files', 'staff/00000000-0000-4000-8000-000000000009/attached.pdf', now() - interval '2 days'),
      ('enquiry-files', 'u3/still-sending.pdf', now()),
      ('media', 'jobs/u4/large.jpg', now() - interval '2 days');
  `);
  const id = await addEnquiry(["u2/sent.pdf"]);
  await as(db, COOPER, "insert into enquiry_files (enquiry_id, path, name) values ($1, 'staff/00000000-0000-4000-8000-000000000009/attached.pdf', 'attached.pdf')", [id]);
  assert.deepEqual((await as<{ name: string }>(db, "service_role", "select unclaimed_uploads() as name")).map((r) => r.name), ["u1/never-sent.pdf"]);
  await assert.rejects(as(db, COOPER, "select unclaimed_uploads()"), /permission denied/);
});

// ---------------------------------------------------------------- page HTML

test("page HTML can't run scripts, but keeps what pages use", () => {
  const dirty = `<p style="text-align:center">Hi <strong>there</strong></p><script>alert(1)</script><img src="x.jpg" onerror="alert(2)"><a href="javascript:alert(3)">x</a><iframe src="https://evil.example/"></iframe><div onclick="alert(4)">y</div>`;
  const clean = safeHtml(dirty);
  for (const bad of ["<script", "onerror", "javascript:", "evil.example", "onclick"]) assert.ok(!clean.includes(bad), bad);
  assert.ok(clean.startsWith('<p style="text-align:center">Hi <strong>there</strong></p>'));
  // Only centring and colour, written the way the build writes them
  assert.equal(safeHtml('<p style="text-align: center; position: fixed; COLOR: red; color: #fff !important">x</p>'), '<p style="text-align:center;color:#fff !important">x</p>');
  const video = '<iframe src="https://www.youtube-nocookie.com/embed/abc" allowfullscreen loading="lazy"></iframe>';
  assert.equal(safeHtml(video), video);
});
