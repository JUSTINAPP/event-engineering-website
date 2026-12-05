import { EnquiryBoard } from "@/components/admin/EnquiryBoard";
import { EnquiryTabs } from "@/components/admin/EnquiryTabs";
import { requireStaff } from "@/lib/admin/auth";
import { listEnquiries, staffNames } from "@/lib/admin/enquiries";
import { repeatContacts } from "@/lib/admin/enquiry";

export const metadata = { title: "Enquiries" };
export const instant = false;

export default async function EnquiriesPage() {
  const { db } = await requireStaff();
  const [enquiries, people] = await Promise.all([listEnquiries(db), staffNames(db)]);
  return (
    <>
      <h1>Enquiries</h1>
      <EnquiryTabs current="" />
      <EnquiryBoard saved={enquiries} people={people} repeats={repeatContacts(enquiries)} now={new Date().getTime()} />
    </>
  );
}
