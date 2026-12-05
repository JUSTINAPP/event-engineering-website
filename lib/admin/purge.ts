/**
 * Deletes what's been in the bin for 30 days, with its uploaded files, and drawings from
 * enquiry forms that were never sent. Needs the secret key. Run daily by app/api/cron/purge,
 * or by hand with `npm run db:purge`.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { BIN_DAYS, RECORDS, type RecordTable } from "./records";

type Binned = { id: string | number; files?: string[]; path?: string };

/** A job as saved, or one version of it in the history. Untrusted JSON: staff can save any shape. */
type JobFields = { id?: string | number; [field: string]: unknown };
type Version = { row_id: string; before: JobFields | null; after: JobFields | null };

/** Photos uploaded in /admin. Photos from the old website are shared between jobs, so they never match. */
const PHOTO = /jobs\/[0-9a-f-]{36}\/(?:large|small)\.jpg/g;
const photosIn = (text: unknown) => (typeof text === "string" ? (text.match(PHOTO) ?? []) : []);

// Stored JSON may not have the shape the site writes. Anything unexpected counts as empty, so a
// malformed version can't stop the clean-up (and only ever means fewer photos are deleted).
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const field = (value: unknown, key: string): unknown => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>)[key] : undefined);

/** Photo paths in a job's image fields only (its cover, image blocks and galleries), never free text such as the title. */
export function imagePaths(job: unknown): string[] {
  const images: unknown[] = [field(job, "featured_image")];
  for (const section of list(field(job, "sections")))
    for (const row of list(field(section, "rows")))
      for (const column of list(field(row, "columns")))
        for (const block of list(field(column, "blocks"))) {
          if (field(block, "type") === "image") images.push(field(block, "image"));
          if (field(block, "type") === "gallery") images.push(...list(field(block, "images")));
        }
  return images.flatMap((img) => [...photosIn(field(img, "src")), ...photosIn(field(img, "srcSet"))]);
}

/**
 * The photos to delete with a binned job: any its image fields have had, in any version.
 * A photo that any other job still in the database (live or binned) mentions anywhere,
 * now or in its history, stays: it may be shown, or restorable, there.
 */
export function photosToDelete(id: string, history: Version[], jobs: JobFields[]): string[] {
  const others = new Set(jobs.map((j) => String(j.id)).filter((j) => j !== id));
  const own = new Set(history.filter((v) => v.row_id === id).flatMap((v) => [...imagePaths(v.before), ...imagePaths(v.after)]));
  const elsewhere = new Set([
    ...jobs.filter((j) => others.has(String(j.id))).flatMap((j) => photosIn(JSON.stringify(j))),
    ...history.filter((v) => others.has(v.row_id)).flatMap((v) => photosIn(JSON.stringify([v.before, v.after]))),
  ]);
  return [...own].filter((path) => !elsewhere.has(path)).sort();
}

/** Every row a query returns, a page at a time (the API returns at most 1,000 at once). */
async function everything<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, what: string): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw new Error(`${what}: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
  }
}

/** Files staff attached to an enquiry, whether or not they're in the bin too. */
async function staffFiles(db: SupabaseClient, enquiry: string | number): Promise<string[]> {
  const { data, error } = await db.from("enquiry_files").select("path").eq("enquiry_id", enquiry);
  if (error) throw new Error(`enquiry_files: ${error.message}`);
  return data.map((f) => f.path as string);
}

async function removeFiles(db: SupabaseClient, bucket: string, paths: string[]) {
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await db.storage.from(bucket).remove(paths.slice(i, i + 100));
    if (error) throw new Error(`${bucket}: ${error.message}`);
  }
}

/** Drawings uploaded over a day ago that no enquiry or staff note has. */
async function removeUnclaimedUploads(db: SupabaseClient): Promise<number> {
  const { data, error } = await db.rpc("unclaimed_uploads");
  if (error) throw new Error(`unclaimed_uploads: ${error.message}`);
  await removeFiles(db, "enquiry-files", data as string[]);
  // The counts that limit uploads only look back a day
  const old = await db.from("upload_links").delete().lt("at", new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString());
  if (old.error) throw new Error(`upload_links: ${old.error.message}`);
  return (data as string[]).length;
}

export async function purgeBin(db: SupabaseClient): Promise<Record<string, number>> {
  const cutoff = new Date(Date.now() - BIN_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const counts: Record<string, number> = {};
  for (const table of Object.keys(RECORDS) as RecordTable[]) {
    const { data, error } = await db.from(table).select("*").lt("deleted_at", cutoff);
    if (error) throw new Error(`${table}: ${error.message}`);
    // Every job and its history, to tell which photos are only this job's
    let jobs: JobFields[] = [];
    let history: Version[] = [];
    if (table === "projects" && data.length) {
      jobs = await everything<JobFields>((from, to) => db.from("projects").select("*").order("id").range(from, to), "projects");
      history = await everything<Version>(
        (from, to) => db.from("audit_log").select("row_id, before, after").eq("table_name", "projects").order("id").range(from, to),
        "audit_log",
      );
    }
    for (const row of data as Binned[]) {
      // Files first: if that fails, the record is still here to try again tomorrow
      if (table === "projects") await removeFiles(db, "media", photosToDelete(String(row.id), history, jobs));
      if (table === "form_submissions") await removeFiles(db, "enquiry-files", [...(row.files ?? []), ...(await staffFiles(db, row.id))]);
      if (table === "enquiry_files") await removeFiles(db, "enquiry-files", [row.path!]);
      const del = await db.from(table).delete().eq("id", row.id).lt("deleted_at", cutoff);
      if (del.error) throw new Error(`${table}: ${del.error.message}`);
      // Gone now, so it no longer keeps photos it shared with a job binned after it
      if (table === "projects") jobs = jobs.filter((j) => String(j.id) !== String(row.id));
    }
    counts[table] = data.length;
  }
  counts["unsent uploads"] = await removeUnclaimedUploads(db);
  return counts;
}
