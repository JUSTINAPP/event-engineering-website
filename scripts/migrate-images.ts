/**
 * Copy every WordPress image into Supabase Storage and point the content at the copies.
 *
 *   npm run images:migrate -- --dry-run     # count and size what would be copied; changes nothing
 *   npm run images:migrate                  # download, upload, then rewrite URLs
 *
 * Options:
 *   --only-used        only images the content links to (skips unused library files and sizes)
 *   --skip-upload      only rewrite URLs for files already in storage
 *   --skip-rewrite     only upload
 *   --concurrency=N    parallel downloads/uploads (default 6)
 *
 * Run after `npm run db:import`; needs NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY
 * and the `media` bucket (supabase/migrations/20261203000005_media_bucket.sql).
 *
 * 1. Collects image URLs under /wp-content/uploads/: every image in the media
 *    library with all its resized copies (WordPress srcsets use them), every
 *    upload URL in the content, and the logos in lib/content/site.ts.
 * 2. Uploads each one that isn't in the bucket yet, at the same path
 *    (media/2024/05/photo.jpg). Re-running resumes where it stopped.
 * 3. Rewrites URLs in pages, team, projects, news (sections, featured image, SEO
 *    image), category/tag SEO images and the media table (url, sizes,
 *    storage_path), but only for files that are in storage, so anything that
 *    failed keeps loading from WordPress.
 *
 * Videos and other files stay on WordPress. Then set NEXT_PUBLIC_MEDIA_URL (it
 * prints the value) so the logos in lib/content/site.ts load from storage too.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { SITE } from "../lib/content/site";
import { adminClient } from "./supabase-admin";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const dryRun = flag("dry-run");
const onlyUsed = flag("only-used");
const concurrency = Number(args.find((a) => a.startsWith("--concurrency="))?.split("=")[1] ?? 6);

const BUCKET = "media";
const UPLOADS = /https?:\/\/(?:www\.)?eventengineering\.com\.au\/wp-content\/uploads\/([^"\\\s,)]+)/g;
const IMAGE_EXT = /\.(jpe?g|png|webp|gif)$/i;
const MIME: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };
const CONTENT_TABLES = ["pages", "team", "projects", "news"] as const;
const TERM_TABLES = ["categories", "tags"] as const;

type ContentRow = { id: number; sections: unknown; featured_image: unknown; seo: unknown };
type TermRow = { id: number; seo: unknown };
type MediaRow = { id: number; url: string; mime_type: string; sizes: Record<string, { url?: string }>; storage_path: string | null };

/** Uploads path as stored on WordPress, decoded: "2024/05/photo.jpg" */
const decodePath = (p: string) => {
  try {
    return decodeURIComponent(p);
  } catch {
    return p;
  }
};
/** Storage key: the same path, with characters Storage doesn't accept replaced. */
const storageKey = (p: string) => p.replace(/[^A-Za-z0-9/!\-_.*'()&$@=;:+,]/g, "-");

async function selectAll<T>(db: SupabaseClient, table: string, columns: string): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select(columns).order("id").range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...(data as T[]));
    if (data.length < 1000) return rows;
  }
}

/** Files already in the bucket, by key. */
async function listBucket(db: SupabaseClient, folders: Set<string>): Promise<Set<string>> {
  const keys = new Set<string>();
  for (const folder of folders) {
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await db.storage.from(BUCKET).list(folder, { limit: 1000, offset });
      if (error) throw new Error(`Storage list ${folder}: ${error.message}`);
      data.filter((f) => f.id).forEach((f) => keys.add(folder ? `${folder}/${f.name}` : f.name));
      if (data.length < 1000) break;
    }
  }
  return keys;
}

async function download(url: string): Promise<{ body: ArrayBuffer; type: string }> {
  let last: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (res.status === 404) throw Object.assign(new Error("404 on WordPress"), { final: true });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { body: await res.arrayBuffer(), type: res.headers.get("content-type") ?? "" };
    } catch (e) {
      last = e;
      if ((e as { final?: boolean }).final) break;
      await new Promise((r) => setTimeout(r, attempt * 1000));
    }
  }
  throw last;
}

/** Run tasks with limited parallelism, reporting progress. */
async function pool<T>(items: T[], n: number, task: (item: T) => Promise<void>) {
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++];
      await task(item);
      if (++done % 100 === 0 || done === items.length) process.stdout.write(`\r  ${done}/${items.length}`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
  if (items.length) process.stdout.write("\n");
}

async function main() {
  const db = adminClient();
  const publicBase = db.storage.from(BUCKET).getPublicUrl("").data.publicUrl.replace(/\/$/, "");

  // ---- 1. What to copy: uploads path -> original URL
  console.log("Reading content from Supabase…");
  const content = Object.fromEntries(
    await Promise.all(
      CONTENT_TABLES.map(async (t) => [t, await selectAll<ContentRow>(db, t, "id, sections, featured_image, seo")] as const),
    ),
  ) as Record<(typeof CONTENT_TABLES)[number], ContentRow[]>;
  const terms = Object.fromEntries(
    await Promise.all(TERM_TABLES.map(async (t) => [t, await selectAll<TermRow>(db, t, "id, seo")] as const)),
  ) as Record<(typeof TERM_TABLES)[number], TermRow[]>;
  const media = await selectAll<MediaRow>(db, "media", "id, url, mime_type, sizes, storage_path");
  if (!media.length) throw new Error("The media table is empty: run `npm run db:import` first.");

  const files = new Map<string, string>();
  const addUrls = (text: string) => {
    for (const m of text.matchAll(UPLOADS)) {
      const p = decodePath(m[1]);
      if (IMAGE_EXT.test(p) && !files.has(p)) files.set(p, m[0]);
    }
  };
  if (!onlyUsed) {
    for (const m of media.filter((x) => x.mime_type.startsWith("image/"))) {
      addUrls(JSON.stringify([m.url, ...Object.values(m.sizes ?? {}).map((s) => s.url)]));
    }
  }
  for (const rows of Object.values(content)) rows.forEach((r) => addUrls(JSON.stringify(r)));
  for (const rows of Object.values(terms)) rows.forEach((r) => addUrls(JSON.stringify(r.seo)));
  addUrls(JSON.stringify(SITE));

  const folders = new Set([...files.keys()].map((p) => storageKey(p).split("/").slice(0, -1).join("/")));
  const inStorage = await listBucket(db, folders);
  const todo = [...files].filter(([p]) => !inStorage.has(storageKey(p)));
  console.log(`${files.size} images; ${files.size - todo.length} already in storage, ${todo.length} to copy.`);
  if (dryRun) {
    console.log("Checking file sizes…");
    let bytes = 0;
    let largest = 0;
    let missing = 0;
    let unknown = 0;
    await pool(todo, concurrency, async ([, url]) => {
      try {
        const res = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(60_000) });
        const size = Number(res.headers.get("content-length"));
        if (res.status === 404) missing++;
        else if (!res.ok || !size) unknown++;
        else {
          bytes += size;
          largest = Math.max(largest, size);
        }
      } catch {
        unknown++;
      }
    });
    const mb = (n: number) => `${(n / 1e6).toFixed(1)} MB`;
    console.log(`Total ${mb(bytes)}, largest file ${mb(largest)}; ${missing} missing on WordPress, ${unknown} of unknown size.`);
    console.log("Dry run: nothing downloaded, uploaded or changed.");
    return;
  }

  // ---- 2. Copy
  const failed: { path: string; error: string }[] = [];
  if (!flag("skip-upload") && todo.length) {
    console.log(`Copying to Storage bucket "${BUCKET}" (${concurrency} at a time)…`);
    await pool(todo, concurrency, async ([p, url]) => {
      try {
        const { body, type } = await download(url);
        const ext = p.split(".").pop()!.toLowerCase();
        const contentType = type.startsWith("image/") ? type.split(";")[0] : MIME[ext];
        const { error } = await db.storage
          .from(BUCKET)
          .upload(storageKey(p), body, { contentType, cacheControl: "31536000", upsert: false });
        if (error && !/exists|duplicate/i.test(error.message)) throw new Error(error.message);
        inStorage.add(storageKey(p));
      } catch (e) {
        failed.push({ path: p, error: e instanceof Error ? e.message : String(e) });
      }
    });
  }

  // ---- 3. Point content at the copies
  if (!flag("skip-rewrite")) {
    console.log("Rewriting image URLs…");
    const rewrite = (value: unknown) =>
      JSON.parse(
        JSON.stringify(value ?? null).replace(UPLOADS, (whole, raw: string) => {
          const key = storageKey(decodePath(raw));
          return inStorage.has(key) ? `${publicBase}/${key}` : whole;
        }),
      );
    let updated = 0;
    const update = async (table: string, id: number, before: object, after: object) => {
      if (JSON.stringify(before) === JSON.stringify(after)) return;
      const { error } = await db.from(table).update(after).eq("id", id);
      if (error) throw new Error(`${table} ${id}: ${error.message}`);
      updated++;
    };
    for (const [table, rows] of Object.entries(content)) {
      for (const r of rows) {
        const before = { sections: r.sections, featured_image: r.featured_image, seo: r.seo };
        await update(table, r.id, before, rewrite(before));
      }
    }
    for (const [table, rows] of Object.entries(terms)) {
      for (const r of rows) await update(table, r.id, { seo: r.seo }, { seo: rewrite(r.seo) });
    }
    for (const m of media) {
      const key = storageKey(decodePath(m.url.split("/wp-content/uploads/")[1] ?? ""));
      const before = { url: m.url, sizes: m.sizes, storage_path: m.storage_path };
      const after = { url: rewrite(m.url), sizes: rewrite(m.sizes), storage_path: inStorage.has(key) ? key : m.storage_path };
      await update("media", m.id, before, after);
    }
    console.log(`  ${updated} rows updated.`);
  }

  // ---- Report
  if (failed.length) {
    console.log(`\n${failed.length} images could not be copied (they still load from WordPress):`);
    failed.slice(0, 50).forEach((f) => console.log(`  ${f.path}: ${f.error}`));
    if (failed.length > 50) console.log(`  …and ${failed.length - 50} more. Re-run to retry them.`);
  }
  console.log(`\nDone. Set NEXT_PUBLIC_MEDIA_URL=${publicBase} so the logos in lib/content/site.ts load from Storage,`);
  console.log('then redeploy (or call revalidateTag("pages"), "projects", "posts" and "taxonomies") to show the new URLs.');
}

main().catch((e) => {
  console.error("\n" + (e instanceof Error ? e.message : e));
  process.exit(1);
});
