/**
 * Supabase settings from the environment (see .env.example).
 * Every Supabase feature checks these and stays off when they're missing.
 */

/** URL and publishable (anon) key: enough to read public content. */
export function supabasePublicConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? { url, key } : null;
}

/** URL and secret (service_role) key: server-only, for writes. Never expose to the browser. */
export function supabaseSecretConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  return url && key ? { url, key } : null;
}
