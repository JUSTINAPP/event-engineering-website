import { redirect } from "next/navigation";
import { getStaff } from "@/lib/admin/auth";

const notFound = () => new Response("Not found", { status: 404 });

/** Opens a file staff attached to an enquiry, through a link that lasts a minute. Staff only. */
export async function GET(_request: Request, { params }: RouteContext<"/admin/enquiries/files/[file]">) {
  const staff = await getStaff();
  const id = Number((await params).file);
  if (!staff || !Number.isSafeInteger(id)) return notFound();
  const { data } = await staff.db.from("enquiry_files").select("path").eq("id", id).is("deleted_at", null).maybeSingle();
  if (!data) return notFound();
  const { data: link, error } = await staff.db.storage.from("enquiry-files").createSignedUrl(data.path, 60);
  if (error) return notFound();
  redirect(link.signedUrl);
}
