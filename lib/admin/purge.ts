/**
 * Deletes what's been in the bin for 30 days, with its uploaded files, and drawings from
 * enquiry forms that were never sent. Needs the secret key. Run daily by app/api/cron/purge,
 * or by hand with `npm run db:purge`.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { BIN_DAYS, RECORDS, type RecordTable } from "./records";

type Binned = { id: string | number; files?: string[]; path?: string };

/** Photos uploaded in /admin, including ones since removed from the job. Photos from the old website are shared, so they stay. */
async function jobPhotos(db: SupabaseClient, id: string | number): Promise<string[]> {
  const { data, error } = await db.from("audit_log").select("before, after").eq("table_name", "projects").eq("row_id", String(id));
  if (error) throw new Error(`audit_log: ${error.message}`);
  return [...new Set(JSON.stringify(data).match(/jobs\/[0-9a-f-]{36}\/(?:large|small)\.jpg/g))];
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
    for (const row of data as Binned[]) {
      // Files first: if that fails, the record is still here to try again tomorrow
      if (table === "projects") await removeFiles(db, "media", await jobPhotos(db, row.id));
      if (table === "form_submissions") await removeFiles(db, "enquiry-files", [...(row.files ?? []), ...(await staffFiles(db, row.id))]);
      if (table === "enquiry_files") await removeFiles(db, "enquiry-files", [row.path!]);
      const del = await db.from(table).delete().eq("id", row.id).lt("deleted_at", cutoff);
      if (del.error) throw new Error(`${table}: ${del.error.message}`);
    }
    counts[table] = data.length;
  }
  counts["unsent uploads"] = await removeUnclaimedUploads(db);
  return counts;
}
