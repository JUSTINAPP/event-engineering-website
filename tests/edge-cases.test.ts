/** Odd input and restores that once failed:  npm test. The ones that need a browser are in tests/e2e/edge-cases.spec.ts. */
import type { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { shortDate, toPlace } from "../lib/admin/enquiry";
import { fromParams } from "../lib/admin/search-types";
import { validateEnquiry } from "../lib/forms/validate";
import { as, testDb } from "./db";

const COOPER = { user: "00000000-0000-4000-8000-000000000001" };
const SAM = { user: "00000000-0000-4000-8000-000000000002" };

let db: PGlite;
const addEnquiry = async (name = "TEST", fields = "{}") =>
  (await as<{ id: string }>(db, "service_role", "insert into form_submissions (form, name, email, message, fields) values ('contact', $1, 'a@example.com', 'Hello', $2) returning id", [name, fields]))[0].id;
const addJob = async (title: string, client: string | null = null) =>
  (await as<{ id: number }>(db, COOPER, "insert into projects (slug, path, title, client) values ($1, $1, $1, $2) returning id", [title, client]))[0].id;
const restore = async (row: unknown, sql: string) => {
  const [{ id }] = await as<{ id: number }>(db, COOPER, "select id from audit_log where row_id = $1 order by id desc limit 1", [String(row)]);
  await db.exec(sql);
  return (await as<{ ok: boolean }>(db, COOPER, "select restore_version($1) as ok", [id]))[0].ok;
};

before(async () => {
  db = await testDb();
  await db.exec(`
    insert into auth.users values ('${COOPER.user}', 'cooper@example.com'), ('${SAM.user}', 'sam@example.com');
    insert into staff (user_id, name) values ('${COOPER.user}', 'Cooper'), ('${SAM.user}', 'Sam');
  `);
});

// ---------------------------------------------------------------- restoring something that's lost what it was linked to

test("an enquiry can be restored after its job is deleted for good", async () => {
  const [id, job] = [await addEnquiry(), await addJob("gone")];
  await as(db, COOPER, "update form_submissions set stage = 'won', quote_value = 500, project_id = $1 where id = $2", [job, id]);
  assert.equal(await restore(id, `update projects set deleted_at = now() where id = ${job}; delete from projects where id = ${job}`), true);
  const [now] = await as(db, COOPER, "select stage, project_id from form_submissions where id = $1", [id]);
  assert.deepEqual(now, { stage: "won", project_id: null });
});

test("an enquiry can be restored after the person handling it leaves", async () => {
  const id = await addEnquiry();
  await as(db, COOPER, "update form_submissions set stage = 'contacted', assigned_to = $1 where id = $2", [SAM.user, id]);
  assert.equal(await restore(id, `delete from staff where user_id = '${SAM.user}'`), true);
  const [now] = await as(db, COOPER, "select stage, assigned_to from form_submissions where id = $1", [id]);
  assert.deepEqual(now, { stage: "contacted", assigned_to: null });
});

test("a job restored after its client went brings the client back", async () => {
  const id = await addJob("client gone", "TEST Client");
  assert.equal(await restore(id, `update projects set client = null, deleted_at = now() where id = ${id}`), true);
  assert.equal((await as(db, COOPER, "select * from clients where name = 'TEST Client'")).length, 1);
});

// ---------------------------------------------------------------- odd text

test("names with accents are found without typing them", async () => {
  await addEnquiry("José Müller", '{"company": "Café Zürich"}');
  await addJob("Fête à Sydney", "Hermès");
  for (const q of ["jose", "José", "muller", "cafe", "zurich"]) assert.equal((await as(db, COOPER, "select * from search_enquiries($1)", [q])).length, 1, q);
  for (const q of ["fete", "Fête", "hermes", "hermès"]) assert.equal((await as<{ r: { total: number } }>(db, COOPER, "select search_jobs($1) as r", [q]))[0].r.total, 1, q);
});

test("a character the database can't hold is left out of searches", () => {
  assert.deepEqual(fromParams(new URLSearchParams("q=a%00b&f=x%00")), { q: "ab", filters: ["x"], sort: "best" });
});

test("a long location isn't cut through the middle of an emoji", () => {
  // Half an emoji can't be saved
  assert.ok(toPlace(`a${"🎉".repeat(90)}`).suburb.isWellFormed());
});

// ---------------------------------------------------------------- dates

test("a date received is Sydney's date, not London's", () => {
  // 8 am on 5 December in Sydney
  assert.equal(shortDate("2026-12-04T21:00:00+00:00"), "5 Dec");
  assert.equal(shortDate("2026-12-04"), "4 Dec");
});

test("the enquiry form catches a mistyped year", () => {
  const values = { name: "Pat", email: "pat@example.com", message: "Hi" };
  assert.equal(validateEnquiry({ ...values, start_date: "0202-05-01" }).ok, false);
  assert.equal(validateEnquiry({ ...values, start_date: "2027-05-01" }).ok, true);
});
