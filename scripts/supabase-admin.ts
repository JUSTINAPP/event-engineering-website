/** Shared setup for scripts that talk to Supabase: loads .env files the way Next.js does. */
import { loadEnvConfig } from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabasePublicConfig, supabaseSecretConfig } from "../lib/supabase/config";

loadEnvConfig(process.cwd());

/** Client with the secret key (bypasses RLS). Exits if the env vars are missing. */
export function adminClient(): SupabaseClient {
  const cfg = supabaseSecretConfig();
  if (!cfg) {
    console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (see .env.example).");
    process.exit(1);
  }
  return createClient(cfg.url, cfg.key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Client with the publishable key, or null when Supabase isn't configured. */
export function publicClient(): SupabaseClient | null {
  const cfg = supabasePublicConfig();
  return cfg ? createClient(cfg.url, cfg.key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
}

/** Upsert rows in batches; throws on the first error. */
export async function upsert(db: SupabaseClient, table: string, rows: object[], onConflict = "id", size = 50) {
  for (let i = 0; i < rows.length; i += size) {
    const { error } = await db.from(table).upsert(rows.slice(i, i + size), { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}
