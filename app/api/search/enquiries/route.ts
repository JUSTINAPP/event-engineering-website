import type { NextRequest } from "next/server";
import { searchText } from "@/lib/admin/search-types";
import { serverClient } from "@/lib/supabase/server";

/** Enquiries for Cmd+K. Like job search, the database checks it's staff. */
export async function GET(request: NextRequest) {
  const q = searchText(request.nextUrl.searchParams.get("q"));
  const { data, error } = await (await serverClient()).rpc("search_enquiries", { q });
  if (error) {
    const signedOut = error.message.includes("permission denied");
    if (!signedOut) console.error("search_enquiries:", error.message);
    return Response.json([], { status: signedOut ? 401 : 500 });
  }
  return Response.json(data, { headers: { "cache-control": "no-store" } });
}
