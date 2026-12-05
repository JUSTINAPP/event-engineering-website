/**
 * Save every table as JSON and CSV in exports/event-engineering-<date>.zip.
 *
 *   npm run db:export
 *
 * The zip includes enquiries, so treat it as private. Photos and drawings aren't in it.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { exportZip } from "../lib/admin/export";
import { adminClient } from "./supabase-admin";

async function main() {
  const { name, zip, counts } = await exportZip(adminClient());
  mkdirSync("exports", { recursive: true });
  writeFileSync(`exports/${name}`, zip);
  console.log(`exports/${name} (${(zip.length / 1e6).toFixed(1)} MB)`);
  for (const [table, n] of Object.entries(counts)) console.log(`  ${table}: ${n}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
