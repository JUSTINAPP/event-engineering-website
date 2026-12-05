import type { NextRequest } from "next/server";
import { jobsForEnquiry } from "@/lib/admin/enquiries";
import { getStaff } from "@/lib/admin/auth";
import { searchText } from "@/lib/admin/search-types";

/** Past jobs to put in a reply, as you type. */
export async function GET(request: NextRequest) {
  const staff = await getStaff();
  if (!staff) return Response.json([], { status: 401 });
  const params = request.nextUrl.searchParams;
  const id = params.get("enquiry") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json([], { status: 400 });
  return Response.json(await jobsForEnquiry(staff.db, id, searchText(params.get("q"))), { headers: { "cache-control": "no-store" } });
}
