/** Tests for supabase/migrations/20261205000005_enquiry_pipeline.sql and lib/admin/enquiry.ts:  npm test */
import type { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import { dayGroups, eventIn, fillTemplate, finishReply, sameContact, sydneyDate, toPlace, waiting, workday, type Enquiry } from "../lib/admin/enquiry";
import { as, testDb, type Who } from "./db";

const COOPER = { user: "00000000-0000-4000-8000-000000000001" };
const SAM = { user: "00000000-0000-4000-8000-000000000002" };
const STRANGER = { user: "00000000-0000-4000-8000-000000000003" };

let db: PGlite;
let id: string;

const add = async (fields = "{}") =>
  (await as<{ id: string }>(db, "service_role", "insert into form_submissions (form, name, email, message, fields) values ('contact', 'TEST Pat', 'pat@example.com', 'Hello', $1) returning id", [fields]))[0].id;
const set = (who: Who, sql: string, which = id) => as(db, who, `update form_submissions set ${sql} where id = $1 returning id`, [which]);
const get = async (which = id) => (await as(db, COOPER, "select * from form_submissions where id = $1", [which]))[0];
const note = async (who: Who = COOPER, body = "Rang Pat") =>
  (await as<{ id: number }>(db, who, "insert into enquiry_notes (enquiry_id, body) values ($1, $2) returning id", [id, body]))[0].id;
const numbers = async (who: Who) => (await as<{ n: Record<string, unknown> }>(db, who, "select enquiry_numbers() as n"))[0].n;

before(async () => {
  db = await testDb();
  await db.exec(`
    insert into auth.users values ('${COOPER.user}', 'cooper@example.com'), ('${SAM.user}', 'sam@example.com'), ('${STRANGER.user}', 'x@example.com');
    insert into staff (user_id, name) values ('${COOPER.user}', 'Cooper'), ('${SAM.user}', null);
  `);
});
beforeEach(async () => {
  id = await add();
});

test("only staff can see or change enquiries and notes", async () => {
  await note();
  for (const table of ["form_submissions", "enquiry_notes"]) {
    assert.ok((await as(db, SAM, `select * from ${table}`)).length);
    assert.equal((await as(db, STRANGER, `select * from ${table}`)).length, 0);
    await assert.rejects(as(db, "anon", `select * from ${table}`), /permission denied/);
  }
  assert.equal((await set(STRANGER, "stage = 'won'")).length, 0);
  await assert.rejects(set("anon", "stage = 'won'"), /permission denied/);
  await assert.rejects(note(STRANGER), /row-level security/);
  await assert.rejects(note("anon"), /permission denied/);
});

test("staff can't change what a customer wrote, or rewrite a note", async () => {
  for (const col of ["name", "email", "message", "fields", "created_at"]) {
    await assert.rejects(set(COOPER, `${col} = ${col}`), /permission denied/, col);
  }
  await note();
  await assert.rejects(as(db, COOPER, "update enquiry_notes set body = 'x'"), /permission denied/);
  await assert.rejects(note(COOPER, "  "), /check constraint/);
});

test("lost needs a reason, and nothing else has one", async () => {
  await assert.rejects(set(COOPER, "stage = 'lost'"), /lost_reason_check/);
  await assert.rejects(set(COOPER, "lost_reason = 'Price'"), /lost_reason_check/);
  await set(COOPER, "stage = 'lost', lost_reason = 'Price'");
  assert.equal((await get()).lost_reason, "Price");
});

test("a status change can be undone", async () => {
  await set(COOPER, "stage = 'lost', lost_reason = 'Price', follow_up_on = '2026-12-10'");
  const [{ id: change }] = await as<{ id: number }>(db, COOPER, "select id from last_edits where row_id = $1", [id]);
  await as(db, COOPER, "select restore_version($1, true)", [change]);
  const now = await get();
  assert.deepEqual([now.stage, now.lost_reason, now.follow_up_on], ["new", null, null]);
});

test("purging an enquiry erases its notes too, and what they said", async () => {
  await note(COOPER, "SECRET one");
  const binned = await note(COOPER, "SECRET two");
  await as(db, COOPER, "update enquiry_notes set deleted_at = now() where id = $1", [binned]);
  await set(COOPER, "deleted_at = now()");
  await as(db, "service_role", "delete from form_submissions where id = $1", [id]);
  assert.equal((await as(db, "owner", "select * from enquiry_notes where enquiry_id = $1", [id])).length, 0);
  assert.equal((await as(db, "owner", "select * from audit_log where (before::text || coalesce(after::text, '')) like '%SECRET%' or after::text like '%SECRET%'")).length, 0);
});

test("purging a job keeps the enquiry it came from", async () => {
  const [{ id: job }] = await as<{ id: number }>(db, COOPER, "insert into projects (slug, path, title) values ('from-enquiry', '/project/from-enquiry/', 'Job') returning id");
  await set(COOPER, `stage = 'won', project_id = ${job}`);
  await as(db, COOPER, "update projects set deleted_at = now() where id = $1", [job]);
  await as(db, "service_role", "delete from projects where id = $1", [job]);
  assert.deepEqual([(await get()).project_id, (await get()).stage], [null, "won"]);
});

test("only staff get staff names", async () => {
  assert.deepEqual(await as(db, SAM, "select name from staff_names()"), [{ name: "Cooper" }, { name: "sam" }]);
  assert.equal((await as(db, STRANGER, "select * from staff_names()")).length, 0);
  await assert.rejects(as(db, "anon", "select * from staff_names()"), /permission denied/);
});

test("the numbers", async () => {
  await db.exec("update form_submissions set deleted_at = now()");
  const [a, b, c, d] = [await add('{"project_type":"events"}'), await add('{"project_type":"events"}'), await add(), await add()];
  await as(db, "service_role", "update form_submissions set created_at = now() - interval '10 hours' where id = $1", [a]);
  await set(COOPER, "stage = 'contacted'", a);
  await set(COOPER, "stage = 'won'", a);
  // Moved by mistake, then back: not a response
  await set(COOPER, "stage = 'contacted'", b);
  await set(COOPER, "stage = 'new'", b);
  // Straight to lost: not a response either
  await set(COOPER, "stage = 'lost', lost_reason = 'Timing'", c);
  await as(db, "service_role", "update form_submissions set created_at = now() - interval '2 years' where id = $1", [d]);
  const n = await numbers(COOPER);
  assert.deepEqual([n.responses, n.won, n.lost, n.types], [1, 1, 1, { events: 2, other: 1 }]);
  assert.equal(Math.round(Number(n.response_hours)), 10);
  assert.deepEqual([(await numbers(STRANGER)).won, (await numbers(STRANGER)).types], [0, {}]);
  await assert.rejects(numbers("anon"), /permission denied/);
});

// ---------------------------------------------------------------- 20261205000006_enquiry_tools.sql

const NEW_TABLES = {
  reply_templates: "(name, body) values ('TEST', 'Hi {name}')",
  saved_filters: "(name, query) values ('TEST', 'status=new')",
  enquiry_files: "(enquiry_id, path, name) values ('ID', 'staff/00000000-0000-4000-8000-000000000009/plan.pdf', 'plan.pdf')",
};

test("templates, saved filters and files: staff only, with history, undo and a bin", async () => {
  for (const [table, values] of Object.entries(NEW_TABLES)) {
    const insert = `insert into ${table} ${values.replace("ID", id)} returning id`;
    await assert.rejects(as(db, STRANGER, insert), /row-level security/, table);
    await assert.rejects(as(db, "anon", insert), /permission denied/, table);
    const [{ id: row }] = await as<{ id: number }>(db, COOPER, insert);
    assert.equal((await as(db, STRANGER, `select * from ${table}`)).length, 0);
    await assert.rejects(as(db, "anon", `select * from ${table}`), /permission denied/);
    await as(db, COOPER, `update ${table} set deleted_at = now() where id = $1`, [row]);
    const log = await as<{ id: number; action: string }>(db, COOPER, "select id, action from audit_log where table_name = $1 and row_id = $2 order by id", [table, String(row)]);
    assert.deepEqual(log.map((l) => l.action), ["add", "bin"], table);
    assert.equal((await as<{ ok: boolean }>(db, COOPER, "select restore_version($1, true) as ok", [log[1].id]))[0].ok, true);
    assert.equal((await as<{ deleted_at: null }>(db, COOPER, `select deleted_at from ${table} where id = $1`, [row]))[0].deleted_at, null);
  }
  // Purging the enquiry takes its files with it, and what they were called
  await set(COOPER, "deleted_at = now()");
  await as(db, "service_role", "delete from form_submissions where id = $1", [id]);
  assert.equal((await as(db, "owner", "select * from enquiry_files")).length, 0);
  assert.equal((await as(db, "owner", "select * from audit_log where table_name = 'enquiry_files' and (before is not null or after is not null)")).length, 0);
});

test("files can't point outside the staff folder", async () => {
  for (const path of ["00000000-0000-4000-8000-000000000009/plan.pdf", "staff/../x.pdf", "staff/00000000-0000-4000-8000-000000000009/a/b.pdf"]) {
    await assert.rejects(as(db, COOPER, "insert into enquiry_files (enquiry_id, path, name) values ($1, $2, 'x')", [id, path]), /check constraint/, path);
  }
});

test("staff can set the event date and quote, but a quote can't be negative", async () => {
  await set(COOPER, "event_on = '2027-01-10', quote_value = 12000");
  await assert.rejects(set(COOPER, "quote_value = -1"), /check constraint/);
});

test("a bulk change is undone all together, or not at all", async () => {
  const other = await add();
  const assign = async (who: { user: string }) => {
    await as(db, who, "update form_submissions set assigned_to = $1 where id in ($2, $3)", [who.user, id, other]);
    return (await as<{ id: number }>(db, COOPER, "select id from last_edits where row_id in ($1, $2)", [id, other])).map((r) => r.id);
  };
  const undo = async (who: Who, ids: number[]) => (await as<{ ok: boolean }>(db, who, "select undo_changes($1) as ok", [ids]))[0].ok;
  const first = await assign(COOPER);
  await set(SAM, "stage = 'contacted'", other);
  assert.equal(await undo(COOPER, first), false);
  assert.deepEqual([(await get()).assigned_to, (await get(other)).assigned_to], [COOPER.user, COOPER.user]);
  const second = await assign(SAM);
  assert.equal(await undo(SAM, second), true);
  assert.deepEqual([(await get()).assigned_to, (await get(other)).assigned_to], [COOPER.user, COOPER.user]);
  await assert.rejects(undo(STRANGER, second), /Staff only/);
});

test("the money", async () => {
  await db.exec("update form_submissions set deleted_at = now()");
  const [a, b, c, d] = [await add(), await add(), await add(), await add()];
  await set(COOPER, "stage = 'quoted', quote_value = 5000", a);
  await set(COOPER, "stage = 'quoted'", b);
  await set(COOPER, "stage = 'won', quote_value = 8000", c);
  await set(COOPER, "stage = 'won', quote_value = 2000", d);
  const n = await numbers(COOPER);
  assert.deepEqual([n.pipeline, n.quoted, n.quoted_blank, n.won_this_month, n.won_this_month_value, n.average_job].map(Number), [5000, 2, 1, 2, 10000, 5000]);
});

test("the list: staff only, and notes count as activity", async () => {
  await note();
  // Compared in the database: times there are to the microsecond, but a JavaScript Date keeps
  // only milliseconds, so a note within a millisecond of the last change looked like no change.
  const [{ latest }] = await as<{ latest: boolean }>(
    db, COOPER,
    "select l.active_at = (select max(n.created_at) from enquiry_notes n where n.enquiry_id = l.id) as latest from enquiry_list l where l.id = $1",
    [id],
  );
  assert.equal(latest, true, "the enquiry's last activity is the note just added");
  assert.equal((await as(db, STRANGER, "select * from enquiry_list")).length, 0);
  await assert.rejects(as(db, "anon", "select * from enquiry_list"), /permission denied/);
});

test("enquiries are found by name, email, company, phone, message and notes", async () => {
  await db.exec("update form_submissions set deleted_at = now()");
  id = (await as<{ id: string }>(db, "service_role", `insert into form_submissions (form, name, email, message, fields)
    values ('contact', 'Hana Hoist TEST', 'hh@example.com', 'A flying system', '{"company": "Hoist Theatre", "phone": "+61 400 123 456"}') returning id`))[0].id;
  await note(COOPER, "Wants a trapdoor");
  const find = async (q: string, who: Who = COOPER) => (await as(db, who, "select * from search_enquiries($1)", [q])).length;
  for (const q of ["hana", "Hoist theat", "hh@example.com", "0400 123 456", "123 456", "flying", "trapdoor"]) assert.equal(await find(q), 1, q);
  for (const q of ["", "hana nobody", "999 999"]) assert.equal(await find(q), 0, q);
  assert.equal(await find("hana", STRANGER), 0);
  await assert.rejects(find("hana", "anon"), /permission denied/);
});

test("past jobs for an enquiry: the closest first, and only ones on the website", async () => {
  const job = (title: string, live: boolean, types: string) =>
    as(db, COOPER, "insert into projects (slug, path, title, show_on_website, types) values ($1, $1, $1, $2, $3)", [title, live, types]);
  await job("Suspended cloud", true, "{events}");
  await job("Suspended draft", false, "{events}");
  await job("Film set", true, "{film-tv}");
  await job("Another event", true, "{events}");
  const enquiry = (await as<{ id: string }>(db, "service_role", `insert into form_submissions (form, name, email, message, fields)
    values ('contact', 'TEST', 'a@example.com', 'We would like a hanging sculpture please', '{"project_type": "events"}') returning id`))[0].id;
  const titles = async (q: string, who: Who = COOPER) => (await as<{ title: string }>(db, who, "select title from jobs_for_enquiry($1, $2)", [enquiry, q])).map((j) => j.title);
  assert.deepEqual(await titles(""), ["Suspended cloud", "Another event"]);
  assert.deepEqual(await titles("film"), ["Film set"]);
  assert.deepEqual(await titles("", STRANGER), []);
  await assert.rejects(titles("", "anon"), /permission denied/);
});

// ---------------------------------------------------------------- lib/admin/enquiry.ts

test("the same contact is spotted by email, phone or company", () => {
  const pat = { email: "Pat@example.com", phone: "+61 400 000 001", company: "Acme" };
  assert.deepEqual(sameContact(pat, { email: "pat@example.com ", phone: "0400 000 001", company: "acme" }), ["email", "phone", "company"]);
  assert.deepEqual(sameContact(pat, { email: "x@example.com", phone: null, company: null }), []);
  assert.deepEqual(sameContact({ email: "a@example.com", phone: "123", company: "" }, { email: "b@example.com", phone: "123", company: "" }), []);
});

test("typed locations are split into parts", () => {
  assert.deepEqual(toPlace("Carriageworks, Eveleigh NSW"), { venue: "Carriageworks", suburb: "Eveleigh", state: "NSW", country: "" });
  assert.deepEqual(toPlace("Hobart, tas 7000"), { venue: "", suburb: "Hobart", state: "TAS", country: "" });
  assert.deepEqual(toPlace("Sydney"), { venue: "", suburb: "Sydney", state: "", country: "" });
});

test("today is Sydney's date", () => {
  assert.equal(sydneyDate(new Date("2026-12-05T14:00:00Z")), "2026-12-06");
});

const NOW = Date.parse("2026-12-05T02:00:00Z");
const daysAgo = (n: number) => new Date(NOW - n * 24 * 60 * 60 * 1000).toISOString();
const enquiry = (e: Partial<Enquiry>): Enquiry => ({
  id: "x", name: "Pat Lee", email: "pat@example.com", created_at: daysAgo(0), stage: "contacted", lost_reason: null, assigned_to: null, follow_up_on: null, client: null,
  project_id: null, event_on: null, start_date: null, quote_value: null, phone: null, company: null, type: null, preview: null, active_at: daysAgo(0), ...e,
});

test("event dates: staff's date wins, and close ones are flagged until it's won or lost", () => {
  const at = (e: Partial<Enquiry>) => eventIn(enquiry(e), "2026-12-05");
  assert.deepEqual(at({ start_date: "2026-12-19" }), { text: "Event in 14 days", soon: true });
  assert.deepEqual(at({ start_date: "2026-12-06", event_on: "2026-12-20" }), { text: "Event in 15 days", soon: false });
  assert.deepEqual(at({ event_on: "2026-12-06", stage: "won" }), { text: "Event tomorrow", soon: false });
  assert.deepEqual(at({ event_on: "2026-12-04" }), { text: "Event was 1 day ago", soon: false });
  assert.equal(at({ start_date: "soon" }), null);
});

test("new enquiries are late after 24 hours", () => {
  assert.deepEqual(waiting(enquiry({ stage: "new", created_at: daysAgo(0.5) }), NOW), { text: "Waiting 12 hr", late: false });
  assert.deepEqual(waiting(enquiry({ stage: "new", created_at: daysAgo(1) }), NOW), { text: "Waiting 1 day", late: true });
  assert.equal(waiting(enquiry({ created_at: daysAgo(9) }), NOW), null);
});

test("My day: each enquiry once, and quiet ones only if nothing's planned", () => {
  const groups = dayGroups(
    [
      enquiry({ id: "late", follow_up_on: "2026-12-04", active_at: daysAgo(9) }),
      enquiry({ id: "today", stage: "new", follow_up_on: "2026-12-05" }),
      enquiry({ id: "new", stage: "new", active_at: daysAgo(9) }),
      enquiry({ id: "quiet", active_at: daysAgo(7) }),
      enquiry({ id: "busy", active_at: daysAgo(6) }),
      enquiry({ id: "planned", active_at: daysAgo(30), follow_up_on: "2027-01-01" }),
      enquiry({ id: "won", stage: "won", active_at: daysAgo(30) }),
    ],
    NOW,
  );
  assert.deepEqual(Object.fromEntries(Object.entries(groups).map(([k, g]) => [k, g.map((e) => e.id)])), {
    Overdue: ["late"], "Due today": ["today"], "New enquiries": ["new"], "Gone quiet": ["quiet"],
  });
});

test("follow-ups land on a weekday", () => {
  assert.deepEqual([1, 2, 3].map((n) => workday("2026-12-04", n)), ["2026-12-07", "2026-12-07", "2026-12-07"]);
});

test("reply templates fill themselves in", () => {
  const body = "Hi {name},\n\nYour {type} project for {company}.\n\nSimilar jobs:\n{jobs}\n\n{me}";
  const filled = fillTemplate(body, enquiry({ company: "Acme" }), "Public art", "Cooper");
  assert.equal(finishReply(filled), "Hi Pat,\n\nYour public art project for Acme.\n\nCooper");
  assert.ok(finishReply(filled.replace("{jobs}", "• Cloud")).includes("Similar jobs:\n• Cloud"));
});
