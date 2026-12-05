import type { NextRequest } from "next/server";
import { searchJobs } from "@/lib/admin/search";
import { fromParams } from "@/lib/admin/search-types";
import { serverClient } from "@/lib/supabase/server";

/**
 * Job search for /admin, as you type. It's under /api/ so it skips proxy.ts, and it
 * leaves the staff check to the database, so each search is one trip there.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const max = Math.min(Number(params.get("max")) || 500, 500);
  try {
    const found = await searchJobs(await serverClient(), fromParams(params), max);
    return Response.json(found, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (String(e).includes("permission denied")) return Response.json({ error: "Please sign in" }, { status: 401 });
    console.error(e);
    return Response.json({ error: "Search failed" }, { status: 500 });
  }
}
