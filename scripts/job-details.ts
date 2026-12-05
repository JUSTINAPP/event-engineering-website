/**
 * Fill in each project's client, location, year and types from the old website.
 *
 *   npm run jobs:details               # count what's filled and blank; changes nothing
 *   npm run jobs:details -- --apply    # save to Supabase, blank fields only
 *
 * --apply needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and
 * the migrations in supabase/migrations/.
 *
 * Each detail comes from the first of these that has it:
 * 1. data/job-details.json: read from the page text by hand, plus corrections
 * 2. "Client:", "Where:" and "Year:" labels on the page
 * 3. WordPress categories (types only)
 *
 * Anything uncertain (a "guess" in the JSON) isn't saved. It's a hint on /admin/needs-details/,
 * where staff fill in what's still blank.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { JOB_TYPE_NAMES, type JobType } from "../lib/content/job-types";
import type { Project } from "../lib/content/types";
import { buildContent } from "./content/build";
import { plainText } from "./content/clean-html";
import { adminClient } from "./supabase-admin";

type Details = { client?: string; location?: string; year?: number; types?: JobType[] };
type Field = keyof Details;
type Guess = { value: string | number | JobType[]; why: string };
type Entry = Details & { guess?: Partial<Record<Field, Guess>>; /** Asked on /admin/needs-details/ until staff answer. */ question?: Partial<Record<Field, string>>; /** A note for whoever edits the JSON. */ check?: string };

const FIELDS: Field[] = ["client", "location", "year", "types"];
const ROOT = path.resolve(import.meta.dirname, "..");

const CATEGORY_TYPES: Record<string, JobType> = {
  "art-architecture": "public-art",
  "permanent-public-art": "public-art",
  "temporary-public-art": "public-art",
  "cave-urban": "public-art",
  "caroline-rothwell": "public-art",
  events: "events",
  "extreme-events": "events",
  stages: "events",
  film: "film-tv",
  tv: "film-tv",
  fitouts: "fitouts",
};

// ---------------------------------------------------------------- reading the page

/** The project's own text, one entry per line. */
function textLines(p: Project): string[] {
  const html = p.sections
    .filter((s) => !s.role)
    .flatMap((s) => s.rows.flatMap((r) => r.columns.flatMap((c) => c.blocks)))
    .flatMap((b) => ("html" in b && b.html ? [b.html] : []));
  return html
    .flatMap((h) => h.split(/<br\s*\/?>|<\/(?:p|div|li|h\d)>/i))
    .map((l) => plainText(l).replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** Some pages run several labels together on one line, so a value ends at the next label. */
const NEXT_LABEL =
  /\s*\b(?:Client|Where|Location|Site|Year|Artists?|Artist\/Client|Collaborators|Designer|Design|Engineering|Role|Fabrication|Brand|Team)\b[^:.]{0,40}:.*$/;

function labelled(lines: string[], label: RegExp): string | undefined {
  for (const line of lines) {
    const m = label.exec(line);
    const value = m && line.slice(m.index + m[0].length).replace(NEXT_LABEL, "").trim();
    if (value) return value;
  }
}

function fromPage(p: Project): Details {
  const lines = textLines(p);
  const year = labelled(lines, /\bYear\s*:/)?.match(/^(?:19|20)\d\d/)?.[0];
  return {
    client: labelled(lines, /\bClient(?: and Architect)?\s*:/),
    location: labelled(lines, /\b(?:Where|Location|Site)\s*:/),
    year: year ? Number(year) : undefined,
    types: [...new Set(p.categories.flatMap((c) => CATEGORY_TYPES[c] ?? []))],
  };
}

const blank = (v: unknown) => v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length);

// ---------------------------------------------------------------- every project

const entries: Record<string, Entry> = JSON.parse(readFileSync(path.join(ROOT, "data/job-details.json"), "utf8"));
const projects = buildContent().projects.sort((a, b) => a.title.localeCompare(b.title));

const unknown = Object.keys(entries).filter((slug) => !projects.some((p) => p.slug === slug));
if (unknown.length) throw new Error(`data/job-details.json: no project called ${unknown.join(", ")}`);
for (const [slug, e] of Object.entries(entries)) {
  const bad = (e.types ?? []).filter((t) => !(t in JOB_TYPE_NAMES));
  if (bad.length) throw new Error(`data/job-details.json: ${slug} has unknown type ${bad.join(", ")}`);
}

const jobs = projects.map((project) => {
  const entry = entries[project.slug] ?? {};
  const page = fromPage(project);
  const details: Details = {
    client: entry.client ?? page.client,
    location: entry.location ?? page.location,
    year: entry.year ?? page.year,
    types: entry.types ?? page.types,
  };
  return { project, entry, details };
});
const LABELS: Record<Field, string> = { client: "Client", location: "Location", year: "Year", types: "Type" };

// ---------------------------------------------------------------- save

async function apply() {
  const db = adminClient();
  const { data, error } = await db.from("projects").select("id, client, location, year, types");
  if (error) throw new Error(`Supabase: ${error.message}`);
  const rows = new Map((data as ({ id: number } & Record<Field, unknown>)[]).map((r) => [r.id, r]));
  let saved = 0;
  for (const { project, details } of jobs) {
    const row = rows.get(project.id);
    if (!row) {
      console.warn(`  not in Supabase, skipped: ${project.slug}`);
      continue;
    }
    const patch = Object.fromEntries(FIELDS.filter((f) => blank(row[f]) && !blank(details[f])).map((f) => [f, details[f]]));
    if (!Object.keys(patch).length) continue;
    const res = await db.from("projects").update(patch).eq("id", project.id);
    if (res.error) throw new Error(`${project.slug}: ${res.error.message}`);
    saved++;
  }
  console.log(`Saved details for ${saved} projects.`);
}

async function main() {
  for (const f of FIELDS) {
    const n = jobs.filter((j) => blank(j.details[f])).length;
    console.log(`${LABELS[f]}: ${jobs.length - n} filled, ${n} blank`);
  }
  if (process.argv.includes("--apply")) await apply();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
