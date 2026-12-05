/**
 * Fill in each job's engineering tags and locations, and tidy its client.
 *
 *   npm run jobs:tags               # preview: writes the list to docs/job-tags-review.md, changes nothing else
 *   npm run jobs:tags -- --apply    # save to Supabase
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY and the migrations in supabase/migrations/.
 *
 * - Tags come from fixed wording rules (lib/admin/tags.ts), blank fields only.
 * - Locations come from data/job-locations.json. The text the website shows doesn't change.
 * - Clients only change where CLIENTS below says so.
 *
 * Every change is in the job's history, so it can be undone there.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import locations from "../data/job-locations.json";
import { suggestTags, TAG_FIELDS, TAG_LABELS, type Tags } from "../lib/admin/tags";
import { adminClient } from "./supabase-admin";

/** Several clients saved as one name, and a stray comma. */
const CLIENTS: Record<string, string> = {
  "Merivale, Alfred": "Merivale",
  "Fairfax Media, ANZ Bank": "Fairfax Media; ANZ Bank",
  "Renault Sport, Formula One Team": "Renault Sport Formula One Team",
};

type Row = Tags & { id: number; slug: string; title: string; client: string | null; location: string | null; places: unknown[]; checked: string[]; job_search: { description: string } | null };

const places = Object.fromEntries(
  Object.entries(locations as Record<string, string[][]>).map(([text, list]) => [text, list.map(([venue, suburb, state, country]) => ({ venue, suburb, state, country }))]),
);

const blank = (v: unknown) => v === null || (Array.isArray(v) && !v.length);

async function main() {
  const db = adminClient();
  console.log(`Database: ${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).host}`);
  const { data, error } = await db
    .from("projects")
    .select(`id, slug, title, client, location, places, checked, ${TAG_FIELDS.join(", ")}, job_search (description)`)
    .is("deleted_at", null)
    .order("title");
  if (error) throw new Error(`Supabase: ${error.message}`);

  const lines: string[] = [];
  const unknown: string[] = [];
  const saved: Record<string, number> = {};
  const jobs = (data as unknown as Row[]).flatMap((job) => {
    const patch: Record<string, unknown> = {};
    const notes: string[] = [];
    if (job.client && CLIENTS[job.client]) {
      patch.client = CLIENTS[job.client];
      notes.push(`Client: ${job.client} → **${patch.client}**`);
    }
    if (job.location && blank(job.places)) {
      const list = places[job.location];
      if (list) {
        patch.places = list;
        notes.push(`Location: ${job.location} → **${list.map((p) => [p.venue, p.suburb, p.state, p.country].filter(Boolean).join(", ")).join("; ")}**`);
      } else unknown.push(`${job.title}: ${job.location}`);
    }
    const suggested = suggestTags(job.slug, job.title, job.job_search?.description ?? "");
    for (const field of TAG_FIELDS) {
      const s = suggested[field];
      if (!s?.sure || !blank(job[field]) || job.checked.includes(field)) continue;
      patch[field] = s.value;
      notes.push(`${TAG_LABELS[field]}: **${[s.value].flat().join(", ")}** (“${s.phrase}”)`);
    }
    if (!notes.length) return [];
    for (const key of Object.keys(patch)) saved[key] = (saved[key] ?? 0) + 1;
    lines.push(`- ${job.title}`, ...notes.map((n) => `  - ${n}`));
    return [{ id: job.id, patch }];
  });

  console.log(`${jobs.length} of ${data.length} jobs have something to fill in:`, saved);
  if (unknown.length) console.log("Locations not in data/job-locations.json:\n  " + unknown.join("\n  "));
  if (!jobs.length) return;
  if (!process.argv.includes("--apply")) {
    const file = path.resolve(import.meta.dirname, "../docs/job-tags-review.md");
    writeFileSync(file, `# Job tags, locations and clients to save\n\nWritten by \`npm run jobs:tags\`. In quotes: the words on the job's page each tag came from.\n\n**Staff: please check the suburbs.** The old website often only said “Sydney”, so many suburbs were filled in from the venue’s name (Carriageworks → Eveleigh, for example). Point out any wrong ones before this list is saved, or fix them on the job’s page in \`/admin\` afterwards.\n\n${lines.join("\n")}\n`);
    console.log("Nothing saved. The full list is in docs/job-tags-review.md. Add -- --apply to save it.");
    return;
  }
  for (const { id, patch } of jobs) {
    const res = await db.from("projects").update(patch).eq("id", id);
    if (res.error) throw new Error(`Job ${id}: ${res.error.message}`);
  }
  console.log(`Saved ${jobs.length} jobs.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
