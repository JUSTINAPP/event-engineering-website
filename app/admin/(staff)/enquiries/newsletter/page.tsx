import { EnquiryTabs } from "@/components/admin/EnquiryTabs";
import { BinButton } from "@/components/admin/RecordButtons";
import { requireStaff } from "@/lib/admin/auth";
import { ago } from "@/lib/format";

export const metadata = { title: "Newsletter sign-ups" };
export const instant = false;

export default async function NewsletterPage() {
  const { db } = await requireStaff();
  const { data, error } = await db
    .from("form_submissions")
    .select("id, email, created_at")
    .eq("form", "newsletter")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(`form_submissions: ${error.message}`);
  return (
    <>
      <h1>Enquiries</h1>
      <EnquiryTabs current="newsletter" />
      {!data.length && <p>No newsletter sign-ups yet.</p>}
      <ul className="admin__rows">
        {data.map((s) => (
          <li key={s.id}>
            <a href={`mailto:${s.email}`}>{s.email}</a> · {ago(s.created_at)}
            <div>
              <BinButton table="form_submissions" id={s.id} name={s.email} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
