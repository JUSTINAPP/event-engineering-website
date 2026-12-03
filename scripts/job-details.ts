/**
 * Fill in each project's client, location, year and types.
 *
 *   npm run jobs:details               # write docs/job-details-review.md; no database access
 *   npm run jobs:details -- --apply    # also save to Supabase, blank fields only
 *
 * --apply needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and
 * supabase/migrations/20261203000006_job_details.sql.
 *
 * Each detail comes from the first of these that has it:
 * 1. data/job-details.json: read from the page text by hand, plus corrections
 * 2. "Client:", "Where:" and "Year:" labels on the page
 * 3. WordPress categories (types only)
 *
 * Anything uncertain (a "guess" in the JSON) is listed for review and not saved.
 * To confirm one, add it to the project's entry, e.g. "client": "Cave Urban".
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { SERVICE_SLUGS, WP_ORIGIN } from "../lib/content/config";
import type { Project } from "../lib/content/types";
import { buildContent } from "./content/build";
import { plainText } from "./content/clean-html";
import { adminClient } from "./supabase-admin";

type JobType = (typeof SERVICE_SLUGS)[number];
type Details = { client?: string; location?: string; year?: number; types?: JobType[] };
type Field = keyof Details;
type Guess = { value: string | number | JobType[]; why: string };
type Entry = Details & { guess?: Partial<Record<Field, Guess>>; check?: string };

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
  const bad = (e.types ?? []).filter((t) => !SERVICE_SLUGS.includes(t));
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

const show = (v: unknown): string =>
  blank(v) ? "" : Array.isArray(v) ? v.map((t: JobType) => TYPE_NAMES[t]).join(", ") : String(v);
const cell = (s: string) => s.replace(/\|/g, "\\|");
const link = (p: Project) => `[${cell(p.title)}](${WP_ORIGIN}${p.wpPath})`;

/** Best guess for a missing detail. */
function guess({ project, entry }: Job, field: Field): Guess {
  const g = entry.guess?.[field];
  if (g) return g;
  if (field !== "year") return { value: "", why: "Not on the page" };
  const [year, month] = project.date.split("-");
  const bulk = year === "2015" && (month === "09" || month === "10");
  return {
    value: Number(year),
    why: bulk ? "When the page was published. Many older jobs were added then, so it may be earlier" : "When the page was published",
  };
}

function review(): string {
  const missing = (f: Field) => jobs.filter((j) => blank(j.details[f]));
  const heading: Record<Field, string> = { client: "Client", location: "Location", year: "Year", types: "Type" };
  const checks = jobs.filter((j) => j.entry.check);
  const complete = jobs.filter((j) => FIELDS.every((f) => !blank(j.details[f]))).length;
  return [
    "# Job details to review",
    "",
    "Generated by `npm run jobs:details`. Don't edit this file; put answers in `data/job-details.json`.",
    "",
    `${complete} of ${jobs.length} jobs have every detail. The gaps below stay blank until confirmed.`,
    "",
    "| Detail | Filled | To review |",
    "|---|---:|---:|",
    ...FIELDS.map((f) => `| ${heading[f]} | ${jobs.length - missing(f).length} | ${missing(f).length} |`),
    "",
    ...FIELDS.flatMap((f) => [
      `## ${heading[f]} (${missing(f).length})`,
      "",
      "| Job | Best guess | Why it's uncertain |",
      "|---|---|---|",
      ...missing(f).map((j) => {
        const g = guess(j, f);
        return `| ${link(j.project)} | ${cell(show(g.value)) || "–"} | ${cell(g.why)} |`;
      }),
      "",
    ]),
    `## Filled, but worth a look (${checks.length})`,
    "",
    "| Job | Note |",
    "|---|---|",
    ...checks.map((j) => `| ${link(j.project)} | ${cell(j.entry.check!)} |`),
    "",
    "## Every job",
    "",
    "| Job | Client | Location | Year | Type |",
    "|---|---|---|---|---|",
    ...jobs.map((j) => `| ${link(j.project)} | ${FIELDS.map((f) => cell(show(j.details[f])) || "–").join(" | ")} |`),
    "",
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
  writeFileSync(path.join(ROOT, REVIEW), review());
  console.log(`${jobs.length} projects -> ${REVIEW}`);
  if (process.argv.includes("--apply")) await apply();
  else console.log("Preview only, nothing saved to Supabase. Add --apply to save.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
