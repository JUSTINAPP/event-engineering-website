import { EnquiryTabs } from "@/components/admin/EnquiryTabs";
import { Empty, PageHead } from "@/components/admin/Page";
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
      <PageHead title="Enquiries" />
      <EnquiryTabs current="newsletter" />
      {data.length ? (
        <ul className="admin__rows">
          {data.map((s) => (
            <li key={s.id}>
              <div>
                <a href={`mailto:${s.email}`}>{s.email}</a>
                <p className="admin__help">Signed up {ago(s.created_at)}</p>
              </div>
              <BinButton table="form_submissions" id={s.id} name={s.email} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No newsletter sign-ups yet">
          <p>People who sign up on the website show up here.</p>
        </Empty>
      )}
    </>
  );
}
