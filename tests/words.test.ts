import assert from "node:assert/strict";
import { test } from "node:test";
import { toCsv } from "../lib/admin/export";
import { describe, differences, willChange, type Change } from "../lib/admin/history";
import { placeText } from "../lib/admin/job";
import { suggestTags } from "../lib/admin/tags";
import { areasOf } from "../lib/content/areas";
import { ago } from "../lib/format";
import locations from "../data/job-locations.json";

const change = (c: Partial<Change>): Change => ({ id: 1, at: "", table_name: "projects", row_id: "1", action: "change", user_name: "Cooper", before: null, after: null, ...c });
const page = (...photos: string[]) => [{ rows: [{ columns: [{ width: 1, blocks: [{ type: "gallery", images: photos.map((src) => ({ src, alt: "" })) }] }] }] }];

test("changes read as plain English", () => {
  assert.equal(describe(change({ before: { location: "Sydney" }, after: { location: "Melbourne" } })), "Cooper changed Location from Sydney to Melbourne");
  assert.equal(
    describe(change({ before: { client: null, types: ["events"], show_on_website: false }, after: { client: "Vivid", types: ["events", "film-tv"], show_on_website: true } })),
    "Cooper set Client to Vivid, changed Type from Events to Events, Film & TV and put it on the website",
  );
  assert.equal(describe(change({ action: "bin" })), "Cooper put it in the bin");
  assert.equal(describe(change({ action: "add", table_name: "form_submissions", user_name: null })), "Sent from the website");
});

test("enquiry changes read as plain English", () => {
  const words = (before: object, after: object) => describe(change({ table_name: "form_submissions", before: { ...before }, after: { ...after } }), { u1: "Sam" });
  assert.equal(words({ stage: "new", assigned_to: null }, { stage: "contacted", assigned_to: "u1" }), "Cooper moved it from New to Contacted and assigned it to Sam");
  assert.equal(words({ follow_up_on: "2026-12-08" }, { follow_up_on: null }), "Cooper finished the follow-up due 8 Dec 2026");
  assert.equal(words({ stage: "quoted", project_id: null }, { stage: "won", project_id: 5 }), "Cooper moved it from Quoted to Won and made it a job");
});

test("photos are counted, and page text that follows the details isn't mentioned", () => {
  assert.deepEqual(differences({ sections: page("a", "b") }, { sections: page("b", "c", "d") }), ["added 2 photos", "removed 1 photo"]);
  assert.deepEqual(differences({ sections: page("a", "b") }, { sections: page("b", "a") }), ["reordered the photos"]);
  assert.deepEqual(differences({ title: "A", sections: [] }, { title: "B", sections: [{ rows: [] }] }), ["changed Title from A to B"]);
});

test("restoring says what it will do", () => {
  assert.deepEqual(willChange({ location: "Sydney", year: 2024 }, { location: null, year: 2023 }), ["change Location from Sydney to blank", "change Year from 2024 to 2023"]);
});

test("times", () => {
  const now = Date.parse("2026-12-05T10:00:00Z");
  assert.deepEqual(["2026-12-05T09:59:40Z", "2026-12-05T09:58:00Z", "2026-12-05T07:00:00Z", "2026-12-04T08:00:00Z", "2026-11-01T00:00:00Z"].map((t) => ago(t, now)), ["just now", "2 min ago", "3 hr ago", "yesterday", "1 Nov 2026"]);
});

test("CSV: quotes, and nothing a spreadsheet would run as a formula", () => {
  const csv = toCsv([{ id: 1, text: '=HYPERLINK("x")', phone: "+61 400 000 000", n: -5, list: ["a"] }, { id: 2, extra: "a,b" }]);
  assert.equal(csv, '﻿id,text,phone,n,list,extra\r\n1,"\'=HYPERLINK(""x"")",+61 400 000 000,-5,"[""a""]",\r\n2,,,,,"a,b"\r\n');
});

test("saving a location in /admin keeps the job in the same area on the portfolio page", () => {
  for (const [text, list] of Object.entries(locations as Record<string, string[][]>)) {
    const saved = list.map(([venue, suburb, state, country]) => placeText({ venue, suburb, state, country })).join("; ");
    assert.deepEqual(areasOf(saved), areasOf(text), `${text} / ${saved}`);
  }
});

test("tags come from what the description says, not words that look like it", () => {
  assert.deepEqual(suggestTags("a", "Cloud", "An aircraft suspended inside the library").structure_types, { value: ["suspended"], phrase: "Cloud | An aircraft suspended inside the library", sure: true });
  assert.deepEqual(suggestTags("a", "Halo", "Play with perception to suspend disbelief"), {});
  assert.equal(suggestTags("a", "Catapult", "A 10.5 metre high catapult threw it an official distance of 76.94 metres").size_m!.value, 10.5);
  assert.equal(suggestTags("a", "Float", "Part of the festival").duration!.sure, false);
});
