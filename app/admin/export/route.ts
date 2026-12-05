import { getStaff } from "@/lib/admin/auth";
import { exportZip } from "@/lib/admin/export";

/** Downloads every table. Staff only; the database checks too. */
export async function GET() {
  const staff = await getStaff();
  if (!staff) return new Response("Not found", { status: 404 });
  const { name, zip } = await exportZip(staff.db);
  // Streamed, because Vercel limits ordinary responses to 4.5 MB
  return new Response(new Blob([zip]).stream(), {
    headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store" },
  });
}
