/** Tests for supabase/migrations/20261205000002_safety_nets.sql:  npm test */
import type { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import { as, testDb, type Who } from "./db";

const COOPER = { user: "00000000-0000-4000-8000-000000000001" };
const SAM = { user: "00000000-0000-4000-8000-000000000002" };
const STRANGER = { user: "00000000-0000-4000-8000-000000000003" };

type Entry = { id: number; action: string; user_name: string | null; before: Record<string, unknown> | null; after: Record<string, unknown> | null };

let db: PGlite;
let job: number;

const history = (table: string, id: unknown) =>
  as<Entry>(db, COOPER, "select * from audit_log where table_name = $1 and row_id = $2 order by id", [table, String(id)]);
const getJob = async (who: Who = COOPER) => (await as(db, who, "select * from projects where id = $1", [job]))[0];
const setJob = (who: Who, set: string) => as(db, who, `update projects set ${set} where id = $1 returning id`, [job]);
const restore = async (who: Who, entry: number, undo = false) =>
  (await as<{ ok: boolean }>(db, who, "select restore_version($1, $2) as ok", [entry, undo]))[0].ok;
const lastEntry = async () => (await history("projects", job)).at(-1)!;
const addEnquiry = async () =>
  (await as<{ id: string }>(db, "service_role", "insert into form_submissions (form, name, email, message) values ('contact', 'Pat', 'pat@example.com', 'Hello') returning id"))[0].id;

before(async () => {
  db = await testDb();
  await db.exec(`
    insert into auth.users values ('${COOPER.user}', 'cooper@example.com'), ('${SAM.user}', 'sam@example.com'), ('${STRANGER.user}', 'x@example.com');
    insert into staff (user_id, name) values ('${COOPER.user}', 'Cooper'), ('${SAM.user}', null);
  `);
});

let n = 0;
beforeEach(async () => {
  n++;
  [{ id: job }] = await as<{ id: number }>(
    db,
    COOPER,
    `insert into projects (slug, path, title, location, types, show_on_website) values ('job-${n}', '/project/job-${n}/', 'Job', 'Sydney', '{events}', true) returning id`,
  );
});

// ---------------------------------------------------------------- history

test("adding and changing a job is logged with who, before and after", async () => {
  await setJob(COOPER, "location = 'Melbourne'");
  const [add, change, ...rest] = await history("projects", job);
  assert.equal(rest.length, 0);
  assert.deepEqual([add.action, add.user_name, add.before, add.after!.location], ["add", "Cooper", null, "Sydney"]);
  assert.deepEqual([change.action, change.before!.location, change.after!.location], ["change", "Sydney", "Melbourne"]);
});

test("staff without a name show as the start of their email; scripts have no name", async () => {
  await setJob(SAM, "client = 'A'");
  await setJob("service_role", "client = 'B'");
  assert.deepEqual((await history("projects", job)).map((e) => e.user_name), ["Cooper", "sam", null]);
});

test("saving without changing anything isn't logged", async () => {
  await setJob(COOPER, "location = location, modified_at = now() + interval '1 day'");
  assert.equal((await history("projects", job)).length, 1);
});

test("nobody can change the history", async () => {
  for (const who of [COOPER, "anon", "service_role"] as Who[]) {
    for (const sql of ["update audit_log set user_name = 'x'", "delete from audit_log", "truncate audit_log", "insert into audit_log (table_name, row_id, action) values ('projects', '1', 'add')"]) {
      await assert.rejects(as(db, who, sql), /permission denied/, `${JSON.stringify(who)}: ${sql}`);
    }
  }
  for (const sql of ["update audit_log set user_name = 'x'", "delete from audit_log", "truncate audit_log"]) {
    await assert.rejects(as(db, "owner", sql), /can't be changed/);
  }
});

test("only staff can read the history", async () => {
  assert.equal((await as(db, STRANGER, "select * from audit_log")).length, 0);
  assert.equal((await as(db, STRANGER, "select * from last_edits")).length, 0);
  await assert.rejects(as(db, "anon", "select * from audit_log"), /permission denied/);
  await assert.rejects(as(db, "anon", "select * from last_edits"), /permission denied/);
});

test("last_edits has each record's latest change", async () => {
  await setJob(SAM, "client = 'A'");
  const rows = await as(db, COOPER, "select user_name from last_edits where table_name = 'projects' and row_id = $1", [String(job)]);
  assert.deepEqual(rows, [{ user_name: "sam" }]);
});

// ---------------------------------------------------------------- undo and restore

test("undo puts a change back, and can itself be undone", async () => {
  await setJob(COOPER, "location = 'Melbourne', types = '{events,fitouts}'");
  assert.equal(await restore(COOPER, (await lastEntry()).id, true), true);
  assert.deepEqual([(await getJob()).location, (await getJob()).types], ["Sydney", ["events"]]);
  assert.equal(await restore(COOPER, (await lastEntry()).id, true), true);
  assert.equal((await getJob()).location, "Melbourne");
});

test("undo won't overwrite a newer change", async () => {
  await setJob(COOPER, "location = 'Melbourne'");
  const mine = (await lastEntry()).id;
  await setJob(SAM, "client = 'Newer'");
  assert.equal(await restore(COOPER, mine, true), false);
  assert.deepEqual([(await getJob()).location, (await getJob()).client], ["Melbourne", "Newer"]);
});

test("undoing a new job puts it in the bin", async () => {
  assert.equal(await restore(COOPER, (await lastEntry()).id, true), true);
  assert.ok((await getJob()).deleted_at);
});

test("any earlier version can be restored, even from the bin", async () => {
  const first = (await lastEntry()).id;
  await setJob(COOPER, "location = 'Melbourne'");
  await setJob(COOPER, "location = 'Perth', deleted_at = now()");
  assert.equal(await restore(SAM, first), true);
  const now = await getJob();
  assert.deepEqual([now.location, now.deleted_at], ["Sydney", null]);
  assert.deepEqual([(await lastEntry()).action, (await lastEntry()).user_name], ["restore", "sam"]);
});

test("restoring keeps what's in columns added since", async () => {
  const first = (await lastEntry()).id;
  await db.exec("alter table projects add column if not exists added_later text");
  await setJob(COOPER, "added_later = 'keep me', location = 'Perth'");
  await restore(COOPER, first);
  assert.deepEqual([(await getJob()).location, (await getJob()).added_later], ["Sydney", "keep me"]);
});

test("only staff can restore", async () => {
  const { id } = await lastEntry();
  await assert.rejects(restore(STRANGER, id), /Staff only/);
  await assert.rejects(restore("anon", id), /permission denied/);
});

// ---------------------------------------------------------------- bin

test("the public can't see what's in the bin; staff can", async () => {
  assert.ok(await getJob("anon"));
  await setJob(COOPER, "deleted_at = now()");
  assert.equal(await getJob("anon"), undefined);
  assert.equal(await getJob(STRANGER), undefined);
  assert.ok(await getJob(COOPER));
  assert.equal((await as(db, "anon", "select * from route_paths where path = $1", [`/project/job-${n}/`])).length, 0);
});

test("nothing can be deleted without going through the bin", async () => {
  await as(db, COOPER, "delete from projects where id = $1", [job]); // no rule lets staff delete, so nothing happens
  assert.ok(await getJob());
  for (const who of ["service_role", "owner"] as Who[]) {
    await assert.rejects(as(db, who, "delete from projects where id = $1", [job]), /bin first/);
    await assert.rejects(as(db, who, "truncate projects cascade"), /bin first/);
  }
  await setJob(COOPER, "deleted_at = now()");
  await as(db, "service_role", "delete from projects where id = $1", [job]);
  const last = await lastEntry();
  assert.deepEqual([last.action, last.before!.title], ["delete", "Job"]);
});

test("staff can bin an enquiry but not change what it says", async () => {
  const id = await addEnquiry();
  await assert.rejects(as(db, COOPER, "update form_submissions set message = 'x' where id = $1", [id]), /permission denied/);
  await as(db, COOPER, "update form_submissions set deleted_at = now() where id = $1", [id]);
  assert.deepEqual((await history("form_submissions", id)).map((e) => e.action), ["add", "bin"]);
  await as(db, STRANGER, "update form_submissions set deleted_at = null where id = $1", [id]);
  const [row] = await as(db, COOPER, "select deleted_at from form_submissions where id = $1", [id]);
  assert.ok(row.deleted_at, "people who aren't staff can't change it");
});

test("purging an enquiry erases it from the history, keeping who binned it and when", async () => {
  const [id, other] = [await addEnquiry(), await addEnquiry()];
  const bin = (on: boolean) => as(db, SAM, `update form_submissions set deleted_at = ${on ? "now()" : "null"} where id = $1`, [id]);
  await bin(true);
  await bin(false);
  await bin(true);
  await as(db, "service_role", "delete from form_submissions where id = $1", [id]);
  const left = await history("form_submissions", id);
  assert.equal(left.length, 1);
  assert.deepEqual([left[0].action, left[0].user_name, left[0].before, left[0].after], ["bin", "sam", null, null]);
  assert.equal((await as(db, "owner", "select * from audit_log where row_id = $1 and (before::text || after::text) like '%pat@%'", [id])).length, 0);
  assert.equal(await restore(COOPER, left[0].id), false);
  assert.equal((await history("form_submissions", other))[0].after!.email, "pat@example.com");
});

// ---------------------------------------------------------------- export and coverage

test("staff and the secret key can export every table in full; nobody else can", async () => {
  const tables = (await as<{ tablename: string }>(db, "owner", "select tablename from pg_tables where schemaname = 'public' order by 1")).map((t) => t.tablename);
  for (const who of [COOPER, "service_role"] as Who[]) {
    const out = await as<{ name: string; rows: unknown[] }>(db, who, "select * from export_tables()");
    assert.deepEqual(out.map((t) => t.name), tables);
    assert.ok(out.find((t) => t.name === "projects")!.rows.length >= 1);
  }
  await assert.rejects(as(db, STRANGER, "select * from export_tables()"), /Staff only/);
  await assert.rejects(as(db, "anon", "select * from export_tables()"), /permission denied/);
});

test("every table staff can edit has a history and a bin", async () => {
  // Tables with a rule that lets people write to them, but without the triggers from protect_table()
  const uncovered = async () =>
    (
      await as<{ relname: string }>(
        db,
        "owner",
        `select c.relname from pg_class c
         where c.relnamespace = 'public'::regnamespace
           and exists (select 1 from pg_policy p where p.polrelid = c.oid and p.polpermissive and p.polcmd <> 'r')
           and (select count(*) from pg_trigger t where t.tgrelid = c.oid and t.tgname in ('log_change', 'bin_first')) < 2`,
      )
    ).map((t) => t.relname);
  assert.deepEqual(await uncovered(), [], "run select public.protect_table('public.<table>') in a migration");

  await db.exec("create table certificates (id bigint primary key); create policy x on certificates for insert to authenticated with check (true);");
  assert.deepEqual(await uncovered(), ["certificates"]);
  await db.exec("select protect_table('public.certificates')");
  assert.deepEqual(await uncovered(), []);
});

test("records from before the history began can be put back to how they were", async () => {
  await db.exec("create table old_records (id bigint primary key, title text); insert into old_records values (1, 'Original'); select protect_table('public.old_records');");
  await db.exec("update old_records set title = 'A'; update old_records set title = 'B';");
  const [start] = await history("old_records", 1);
  assert.equal(start.action, "start");
  assert.equal(await restore(COOPER, start.id), true);
  assert.deepEqual(await as(db, "owner", "select title from old_records"), [{ title: "Original" }]);
});

test("no one can run protect_table through the API", async () => {
  for (const who of [COOPER, "anon", "service_role"] as Who[]) {
    await assert.rejects(as(db, who, "select protect_table('public.news')"), /permission denied/);
  }
});
