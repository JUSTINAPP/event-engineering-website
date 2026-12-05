import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { purgeBin } from "@/lib/admin/purge";
import { supabaseSecretConfig } from "@/lib/supabase/config";

/** Empties the 30-day-old part of the bin. Vercel calls this daily (vercel.json) with CRON_SECRET. */
export async function GET(request: Request) {
  // Otherwise the build saves its answer, and the bin is never emptied
  await connection();
  const secret = process.env.CRON_SECRET;
  const cfg = supabaseSecretConfig();
  if (!secret || !cfg || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Not found", { status: 404 });
  const db = createClient(cfg.url, cfg.key, { auth: { persistSession: false, autoRefreshToken: false } });
  return Response.json({ deleted: await purgeBin(db) });
}
