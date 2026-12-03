/**
 * Fill in each project's client, location, year and types.
 *
 *   npm run jobs:details               # count what's filled and blank; changes nothing
 *   npm run jobs:details -- --apply    # save to Supabase, blank fields only
 *   npm run jobs:details -- --review   # rewrite docs/job-details-review.md
 *
 * Staff write answers in the review file and --review replaces it, so copy any
 * answers into data/job-details.json first.
 *
 * --apply needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and
 * the migrations in supabase/migrations/.
 *
 * Each detail comes from the first of these that has it:
 * 1. data/job-details.json: read from the page text by hand, plus corrections
 * 2. "Client:", "Where:" and "Year:" labels on the page
 * 3. WordPress categories (types only)
 *
 * Anything uncertain (a "guess" in the JSON) is a hint in the review file and not saved.
 * To confirm one, add it to the project's entry, e.g. "client": "Cave Urban".
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { type SERVICE_SLUGS, WP_ORIGIN } from "../lib/content/config";
import type { Project } from "../lib/content/types";
import { buildContent } from "./content/build";
import { plainText } from "./content/clean-html";
import { adminClient } from "./supabase-admin";

/** The service pages, plus fitouts (which has no service page). */
type JobType = (typeof SERVICE_SLUGS)[number] | "fitouts";
type Details = { client?: string; location?: string; year?: number; types?: JobType[] };
type Field = keyof Details;
type Guess = { value: string | number | JobType[]; why: string };
type Entry = Details & { guess?: Partial<Record<Field, Guess>>; /** A note for whoever edits the JSON. */ check?: string };

const FIELDS: Field[] = ["client", "location", "year", "types"];
const ROOT = path.resolve(import.meta.dirname, "..");
const REVIEW = "docs/job-details-review.md";

const TYPE_NAMES: Record<JobType, string> = {
  "public-art": "Public art",
  "film-tv": "Film & TV",
  events: "Events",
  "high-risk-works-and-specialist-rigging-design": "High-risk/rigging",
  "project-management": "Project management",
  reporting: "Reporting",
  fitouts: "Fitouts",
};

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
  const bad = (e.types ?? []).filter((t) => !(t in TYPE_NAMES));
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
type Job = (typeof jobs)[number];

// ---------------------------------------------------------------- review list

const LABELS: Record<Field, string> = { client: "Client", location: "Location", year: "Year", types: "Type" };

const missing = (j: Job) => FIELDS.filter((f) => blank(j.details[f]));

/** What might help someone answer: a likely value, or when the page went up. */
function hint({ project, entry }: Job, field: Field): string {
  const value = entry.guess?.[field]?.value;
  if (Array.isArray(value) ? value.length : value) {
    return ` (maybe ${Array.isArray(value) ? value.map((t) => TYPE_NAMES[t]).join(", ") : value})`;
  }
  return field === "year" ? ` (page published in ${project.date.slice(0, 4)})` : "";
}

function review(): string {
  const todo = jobs.filter((j) => missing(j).length);
  return [
    "# Job details we still need",
    "",
    `${todo.length} jobs on the website are missing a detail. Write the answer after the colon, and leave it blank if you don't know.`,
    "",
    "- **Client:** who hired Event Engineering, which isn't always the artist or the brand.",
    "- **Year:** when the work was done.",
    `- **Type:** one or more of ${Object.values(TYPE_NAMES).join(", ")}. If none fits, say what it was.`,
    "",
    "“Maybe” is only a guess from the website, so please confirm or correct it.",
    "",
    ...todo.flatMap((j) => [
      `## [${j.project.title.replace(/\|/g, "\\|")}](${WP_ORIGIN}${j.project.wpPath})`,
      "",
      ...missing(j).map((f) => `- **${LABELS[f]}**${hint(j, f)}:`),
      "",
    ]),
  ].join("\n");
}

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
  if (process.argv.includes("--review")) {
    writeFileSync(path.join(ROOT, REVIEW), review());
    console.log(`Wrote ${REVIEW}`);
  }
  if (process.argv.includes("--apply")) await apply();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
