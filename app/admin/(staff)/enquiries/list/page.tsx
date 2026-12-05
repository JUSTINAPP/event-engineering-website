import { EnquiryTable } from "@/components/admin/EnquiryTable";
import { EnquiryTabs } from "@/components/admin/EnquiryTabs";
import { requireStaff } from "@/lib/admin/auth";
import { listEnquiries, listFilters, staffNames } from "@/lib/admin/enquiries";

export const metadata = { title: "Enquiries list" };
export const instant = false;

export default async function EnquiryListPage() {
  const { db } = await requireStaff();
  const [enquiries, people, filters] = await Promise.all([listEnquiries(db), staffNames(db), listFilters(db)]);
  return (
    <>
      <h1>Enquiries</h1>
      <EnquiryTabs current="list" />
      <EnquiryTable saved={enquiries} people={people} filters={filters} now={new Date().getTime()} />
    </>
  );
}
