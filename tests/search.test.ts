/** Tests for job tags, clients, locations and search:  npm test */
import type { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { as, testDb, type Who } from "./db";

const COOPER = { user: "00000000-0000-4000-8000-000000000001" };
const STRANGER = { user: "00000000-0000-4000-8000-000000000003" };

type Found = { total: number; words: string[]; counts: Record<string, number>; jobs: { id: number; title: string; client: string | null; extract: string | null }[] };

let db: PGlite;

const add = async (title: string, fields: Record<string, unknown> = {}) => {
  const row: Record<string, unknown> = { slug: title, path: `/project/${title}/`, title, show_on_website: true, ...fields };
  const cols = Object.keys(row);
  const sql = `insert into projects (${cols}) values (${cols.map((_, i) => `$${i + 1}`)}) returning id`;
  return (await as<{ id: number }>(db, COOPER, sql, Object.values(row)))[0].id;
};
const search = async (q = "", filters: string[] = [], sort = "best", who: Who = COOPER) =>
  (await as<{ r: Found }>(db, who, "select search_jobs($1, $2, $3) as r", [q, filters, sort]))[0].r;
const titles = async (...args: Parameters<typeof search>) => (await search(...args)).jobs.map((j) => j.title);
const names = async () => (await as<{ name: string }>(db, COOPER, "select name from clients order by name")).map((c) => c.name);
const change = (id: number, sql: string) => as(db, COOPER, `update projects set ${sql} where id = $1`, [id]);
const page = (html: string) => JSON.stringify([{ rows: [{ columns: [{ width: 1, blocks: [{ type: "html", html }] }] }] }]);

// A new in-memory database each time
beforeEach(async () => {
  db = await testDb();
  await db.exec(`
    insert into auth.users values ('${COOPER.user}', 'cooper@example.com'), ('${STRANGER.user}', 'x@example.com');
    insert into staff (user_id, name) values ('${COOPER.user}', 'Cooper');
  `);
});

test("each client is kept once, with one spelling, and goes when no job has it", async () => {
  await add("a", { client: "Mandylights" });
  const b = await add("b", { client: " mandylights ;HUMM; humm" });
  assert.deepEqual((await as(db, COOPER, "select client from projects where id = $1", [b]))[0], { client: "Mandylights; HUMM" });
  assert.deepEqual(await names(), ["HUMM", "Mandylights"]);
  await change(b, "client = 'Humm Pty Ltd'");
  assert.deepEqual(await names(), ["Humm Pty Ltd", "Mandylights"]);
});

test("undoing a change to a job puts its client and location back", async () => {
  const id = await add("a", { client: "HUMM", places: '[{"venue": "QVB", "suburb": "Sydney", "state": "NSW"}]' });
  await change(id, "client = 'Other', places = '[]'");
  assert.deepEqual([await names(), (await as(db, COOPER, "select * from locations")).length], [["Other"], 0]);
  const [{ last }] = await as<{ last: number }>(db, COOPER, "select max(id) as last from audit_log");
  await as(db, COOPER, "select restore_version($1, true)", [last]);
  assert.deepEqual(await names(), ["HUMM"]);
  assert.deepEqual(await as(db, COOPER, "select venue, suburb, state, country from locations"), [{ venue: "QVB", suburb: "Sydney", state: "NSW", country: "" }]);
});

test("search: synonyms, half-typed words, every word needed", async () => {
  await add("Cloud", { sections: page("<p>An aircraft suspended in the library</p>") });
  await add("Stage", { structure_types: ["freestanding"], client: "HUMM" });
  await add("The Voice");
  for (const q of ["hanging", "hang", "hangi", "susp", "Suspended aircraft", "the aircraft"]) assert.deepEqual(await titles(q), ["Cloud"], q);
  for (const q of ["free-standing", "humm stage", "freest"]) assert.deepEqual(await titles(q), ["Stage"], q);
  assert.deepEqual(await titles("the voice"), ["The Voice"]);
  assert.deepEqual(await titles("aircraft humm"), []);
  assert.equal((await titles("  ")).length, 3);
  assert.ok(await titles("a & b | ! ( ' \\ * :"), "symbols don't break it");
  assert.equal((await search("hanging")).jobs[0].extract, "An aircraft suspended in the library");
});

test("a title match comes before a mention in the description", async () => {
  await add("Other", { sections: page("<p>Near the bamboo</p>") });
  await add("Bamboo tower");
  assert.deepEqual(await titles("bamboo"), ["Bamboo tower", "Other"]);
});

test("filters narrow each other, and their counts match", async () => {
  await add("a", { types: ["events"], structure_types: ["suspended"], size_m: 2, materials: ["Steel "] });
  await add("b", { types: ["events"], size_m: 12 });
  assert.deepEqual((await search("", ["type:events"])).counts, { "type:events": 2, "structure:suspended": 1, "scale:small": 1, "scale:large": 1, "material:steel": 1 });
  assert.deepEqual(await titles("", ["type:events", "scale:large"]), ["b"]);
  assert.deepEqual(await titles("", [], "title"), ["a", "b"]);
});

test("small, medium and large follow scale_limits", async () => {
  const scales = async () => (await as<{ s: string }>(db, COOPER, "select job_scale(m) as s from unnest(array[2.9, 3, 10, 10.1]) m")).map((r) => r.s);
  assert.deepEqual(await scales(), ["small", "medium", "medium", "large"]);
  await add("a", { size_m: 5 });
  assert.deepEqual(await titles("large"), []);
  await db.exec("update scale_limits set small_under = 2, large_over = 4");
  assert.deepEqual(await titles("large"), ["a"]);
});

test("similar jobs: sharing something rare counts for more", async () => {
  const a = await add("a", { types: ["events"], client: "HUMM" });
  await add("b", { types: ["events"] });
  await add("c", { types: ["events"] });
  await add("d", { client: "HUMM" });
  await add("e", { types: ["film-tv"] });
  const rows = await as<{ title: string; shared: string[] }>(db, COOPER, "select title, shared from similar_jobs($1)", [a]);
  assert.deepEqual(rows[0], { title: "d", shared: ["client:HUMM"] });
  assert.deepEqual(rows.map((r) => r.title).sort(), ["b", "c", "d"]);
});

test("only staff can search, and what's in the bin is left out", async () => {
  const id = await add("Secret draft", { show_on_website: false, client: "HUMM" });
  assert.equal((await search("secret")).total, 1);
  assert.equal((await search("", [], "best", STRANGER)).total, 0);
  await assert.rejects(search("", [], "best", "anon"), /permission denied/);
  for (const t of ["clients", "project_clients", "locations", "project_locations", "job_search", "scale_limits", "search_synonyms"]) {
    await assert.rejects(as(db, "anon", `select * from ${t}`), /permission denied/, t);
    assert.equal((await as(db, STRANGER, `select * from ${t}`)).length, 0, t);
    await assert.rejects(as(db, COOPER, `insert into ${t} default values`), /permission denied/, t);
  }
  await change(id, "deleted_at = now()");
  assert.equal((await search("secret")).total, 0);
});
