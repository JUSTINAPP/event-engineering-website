import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import { supabasePublicConfig } from "./config";

/**
 * A client that acts as the signed-in person (or the public, if nobody is), so
 * row-level security decides what it can read and change.
 * null when Supabase isn't configured.
 */
export function sessionClient(cookies: CookieMethodsServer) {
  const cfg = supabasePublicConfig();
  if (!cfg) return null;
  return createServerClient(cfg.url, cfg.key, {
    cookies,
    // Only the server reads the session. Not `secure` locally: Safari drops secure cookies on http://localhost.
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: !!process.env.VERCEL },
  });
}
