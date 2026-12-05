import { EnquiryTabs } from "@/components/admin/EnquiryTabs";
import { TemplateEditor } from "@/components/admin/TemplateEditor";
import { PageHead } from "@/components/admin/Page";
import { requireStaff } from "@/lib/admin/auth";
import { listTemplates } from "@/lib/admin/enquiries";

export const metadata = { title: "Reply templates" };
export const instant = false;

export default async function TemplatesPage() {
  const { db } = await requireStaff();
  const templates = await listTemplates(db);
  return (
    <>
      <PageHead title="Enquiries" />
      <EnquiryTabs current="templates" />
      <p className="admin__help">
        These fill themselves in when you use a template on an enquiry: {"{name}"} (first name), {"{company}"}, {"{type}"} (like “public art”), {"{jobs}"} (links to the past jobs
        you tick) and {"{me}"} (your name). Everyone shares the same templates.
      </p>
      <ul className="admin__cards">
        {templates.map((t) => (
          <li key={t.id}>
            <TemplateEditor template={t} />
          </li>
        ))}
        <li>
          <h2>New template</h2>
          <TemplateEditor template={null} />
        </li>
      </ul>
    </>
  );
}
