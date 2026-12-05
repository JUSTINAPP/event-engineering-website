/**
 * Delete what's been in the bin for 30 days, for good. The website does this
 * daily once it's on Vercel (app/api/cron/purge).
 *
 *   npm run db:purge
 */
import { purgeBin } from "../lib/admin/purge";
import { adminClient } from "./supabase-admin";

purgeBin(adminClient()).then(
  (counts) => console.log("Deleted for good:", counts),
  (e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
