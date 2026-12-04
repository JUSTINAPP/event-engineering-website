import { redirect } from "next/navigation";
import { getStaff } from "@/lib/admin/auth";

const notFound = () => new Response("Not found", { status: 404 });

/** Opens an enquiry's drawing through a link that lasts a minute. Staff only. */
export async function GET(_request: Request, { params }: RouteContext<"/admin/enquiries/[id]/files/[n]">) {
  const staff = await getStaff();
  if (!staff) return notFound();
  const { id, n } = await params;
  const { data } = await staff.db.from("form_submissions").select("files").eq("id", id).maybeSingle();
  const path = (data?.files as string[] | undefined)?.[Number(n)];
  if (!path) return notFound();
  const { data: link, error } = await staff.db.storage.from("enquiry-files").createSignedUrl(path, 60);
  if (error) return notFound();
  redirect(link.signedUrl);
}
