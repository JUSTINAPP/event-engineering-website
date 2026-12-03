/**
 * When Supabase is configured, replace data/content/paths.json (the list of
 * real pages that proxy.ts serves; everything else gets a 404) with the paths
 * in Supabase's route_paths view. Runs after build-content in `npm run content`.
 * Without Supabase it does nothing, and the list from the WordPress export stays.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { publicClient } from "./supabase-admin";

async function main() {
  const db = publicClient();
  if (!db) return;
  const { data, error } = await db.from("route_paths").select("path").order("path");
  if (error) throw new Error(`Supabase route_paths: ${error.message}`);
  const paths = (data as { path: string }[]).map((r) => r.path);
  writeFileSync(path.resolve(import.meta.dirname, "../data/content/paths.json"), JSON.stringify(paths));
  console.log(`paths: ${paths.length} page paths from Supabase -> data/content/paths.json`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
