import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { AFTER_SIGN_IN } from "@/lib/admin/signed-out";
import { serverClient } from "@/lib/supabase/server";

/**
 * Where the sign-in link lands. Supabase's default email sends `code`, which only
 * works in the browser that asked for it; `token_hash` (scripts/add-staff.ts, or
 * a custom email template) works in any browser.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const token_hash = params.get("token_hash");
  const db = await serverClient();
  let ok = false;
  if (code) ok = !(await db.auth.exchangeCodeForSession(code)).error;
  else if (token_hash) ok = !(await db.auth.verifyOtp({ type: "email", token_hash })).error;
  if (!ok) redirect("/admin/login/?failed=1");
  // Opened /finder/ while signed out (proxy.ts): back there. Only that one place, never a URL from outside.
  const store = await cookies();
  const back = store.get(AFTER_SIGN_IN)?.value === "/finder/";
  if (back) store.delete({ name: AFTER_SIGN_IN, path: "/admin/" });
  redirect(back ? "/finder/" : "/admin/");
}
