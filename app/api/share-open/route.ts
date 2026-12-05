import { isShareCode } from "@/lib/finder/shares";
import { supabasePublicConfig } from "@/lib/supabase/config";
import { serverClient } from "@/lib/supabase/server";

/**
 * A share page was opened in a browser (components/finder/CountOpen.tsx). As the
 * signed-in person if there is one: record_share_open() doesn't count staff.
 */
export async function POST(request: Request) {
  const { code } = (await request.json().catch(() => ({}))) as { code?: unknown };
  if (typeof code !== "string" || !isShareCode(code) || !supabasePublicConfig()) return new Response(null, { status: 400 });
  const { error } = await (await serverClient()).rpc("record_share_open", { code });
  if (error) console.error("record_share_open:", error.message);
  return new Response(null, { status: 204 });
}
