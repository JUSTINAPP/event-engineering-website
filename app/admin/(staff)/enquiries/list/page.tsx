import { EnquiryTable } from "@/components/admin/EnquiryTable";
import { EnquiryTabs } from "@/components/admin/EnquiryTabs";
import { PageHead } from "@/components/admin/Page";
import { requireStaff } from "@/lib/admin/auth";
import { listEnquiries, listFilters, staffNames } from "@/lib/admin/enquiries";

export const metadata = { title: "Enquiries list" };
export const instant = false;

export default async function EnquiryListPage() {
  const { db } = await requireStaff();
  const [enquiries, people, filters] = await Promise.all([listEnquiries(db), staffNames(db), listFilters(db)]);
  return (
    <>
      <PageHead title="Enquiries" />
      <EnquiryTabs current="list" />
      <EnquiryTable saved={enquiries} people={people} filters={filters} now={new Date().getTime()} />
    </>
  );
}
