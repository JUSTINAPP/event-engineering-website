/** Tests for what Vercel's security review found (20261205000009_security_fixes.sql):  npm test */
import type { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { photosToDelete } from "../lib/admin/purge";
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
  // Compared with the database's own clock for that save, not the computer's: the time between them varies
  const [{ fresh }] = await as<{ fresh: boolean }>(db, COOPER, "update form_submissions set deleted_at = now() - interval '10 seconds' where id = $1 returning deleted_at = now() as fresh", [id]);
  assert.equal(fresh, true, "binned as of the moment it was saved, not the date sent");
  const at = await binnedAt(id);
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
  // Binned as of the restore itself, which the history records
  const [{ fresh }] = await as<{ fresh: boolean }>(
    db, COOPER,
    "select f.deleted_at = a.at as fresh from form_submissions f join audit_log a on a.row_id = f.id::text where f.id = $1 order by a.id desc limit 1",
    [id],
  );
  assert.equal(fresh, true, "back in the bin as of the restore, not its first binning");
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

// ---------------------------------------------------------------- bin clean-up (finding #14)

test("the bin clean-up deletes a binned job's own photos, and never another job's", () => {
  const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
  const [own, removed, victim, shared, gone] = [1, 2, 3, 4, 5].map(uuid);
  const url = (id: string, size = "large") => `https://example.supabase.co/storage/v1/object/public/media/jobs/${id}/${size}.jpg`;
  const photo = (id: string) => ({ src: url(id), alt: "", srcSet: `${url(id, "small")} 800w, ${url(id)} 1600w` });
  const gallery = (...ids: string[]) => [{ rows: [{ columns: [{ width: 1, blocks: [{ type: "gallery" as const, images: ids.map(photo) }] }] }] }];

  // Job 1 is being deleted for good. Its title has another job's photo path pasted into it.
  const binned = { id: 1, title: `Decoy jobs/${victim}/large.jpg and jobs/${victim}/small.jpg`, featured_image: photo(own), sections: gallery(own, shared) };
  const live = { id: 2, title: "Real job", featured_image: photo(victim), sections: gallery(shared) };
  const history = [
    { row_id: "1", before: null, after: { ...binned, sections: gallery(own, removed, shared) } },
    { row_id: "1", before: { ...binned, sections: gallery(own, removed, shared) }, after: binned },
    { row_id: "2", before: null, after: live },
    // A job deleted for good earlier no longer keeps a photo
    { row_id: "9", before: null, after: { id: 9, title: "Old", featured_image: photo(gone), sections: [] } },
    { row_id: "1", before: binned, after: { ...binned, featured_image: photo(gone) } },
  ];
  const deleted = photosToDelete("1", history, [binned, live]);
  assert.ok(!deleted.some((p) => p.includes(victim)), "a path pasted into a binned job's title must survive the clean-up");
  assert.ok(!deleted.some((p) => p.includes(shared)), "a photo another job still shows must survive");
  assert.deepEqual(deleted, [own, removed, gone].flatMap((id) => [`jobs/${id}/large.jpg`, `jobs/${id}/small.jpg`]).sort());
});

// ---------------------------------------------------------------- permissions (20261205000010_tighten_grants.sql)

test("visitors have no write permission on the website's content", async () => {
  const content = ["categories", "media", "news", "news_categories", "pages", "project_categories", "project_tags", "projects", "redirects", "route_paths", "tags", "team"];
  for (const table of content) {
    for (const write of ["INSERT", "UPDATE", "DELETE"]) {
      const [{ ok }] = await as<{ ok: boolean }>(db, "owner", "select has_table_privilege('anon', $1, $2) as ok", [`public.${table}`, write]);
      assert.equal(ok, false, `anon can ${write} ${table}`);
    }
    const [{ ok }] = await as<{ ok: boolean }>(db, "owner", "select has_table_privilege('anon', $1, 'SELECT') as ok", [`public.${table}`]);
    assert.equal(ok, true, `anon can still read ${table}`);
  }
});

test("trigger functions can't be called through the API, and still run as triggers", async () => {
  const callable = await as<{ name: string }>(
    db, "owner",
    `select p.oid::regprocedure::text as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prorettype = 'trigger'::regtype
       and (has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE'))`,
  );
  assert.deepEqual(callable.map((f) => f.name), [], "trigger functions anyone signed in or out can execute");
  // Staff saving a job still goes through log_change, tidy_job and the rest
  const [{ id }] = await as<{ id: number }>(db, COOPER, "insert into projects (slug, path, title) values ('test-grants', '/project/test-grants/', 'TEST grants') returning id");
  const [{ n }] = await as<{ n: number }>(db, COOPER, "select count(*)::int as n from audit_log where table_name = 'projects' and row_id = $1", [String(id)]);
  assert.equal(n, 1, "adding a job is recorded in the history");
});

test("a job saved with malformed page data can't stop the bin clean-up", () => {
  const path = "jobs/00000000-0000-4000-8000-000000000001/large.jpg";
  const shapes = [
    { sections: { rows: [] } },
    { sections: "text" },
    { sections: [null, 1, "x", { rows: "x" }, { rows: [{ columns: { blocks: [] } }] }] },
    { sections: [{ rows: [{ columns: [{ blocks: [null, { type: "gallery", images: { 0: 1 } }, { type: "gallery", images: [null, 7] }, { type: "image" }] }] }] }] },
    { featured_image: "jobs/x", sections: null },
    { featured_image: [path] },
  ];
  for (const shape of shapes) {
    const history = [{ row_id: "1", before: null, after: { id: 1, ...shape } }, { row_id: "1", before: { id: 1, ...shape }, after: null }];
    assert.doesNotThrow(() => photosToDelete("1", history, [{ id: 1, ...shape }, { id: 2, sections: { bad: true } }]), JSON.stringify(shape));
  }
  // A good version next to malformed ones still has its photo deleted
  const good = { id: 1, featured_image: { src: `https://example.supabase.co/storage/v1/object/public/media/${path}` } };
  assert.deepEqual(photosToDelete("1", [{ row_id: "1", before: { id: 1, sections: { x: 1 } }, after: good }], [good]), [path]);
});
