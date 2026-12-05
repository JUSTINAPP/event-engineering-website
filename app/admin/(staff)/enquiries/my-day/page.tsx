import Link from "next/link";
import { EnquiryTabs } from "@/components/admin/EnquiryTabs";
import { MyDay } from "@/components/admin/MyDay";
import { requireStaff } from "@/lib/admin/auth";
import { listEnquiries, staffNames } from "@/lib/admin/enquiries";
import { mine } from "@/lib/admin/enquiry";

export const metadata = { title: "My day" };
export const instant = false;

export default async function MyDayPage({ searchParams }: PageProps<"/admin/enquiries/my-day">) {
  const { db, id: me } = await requireStaff();
  const everyone = (await searchParams).everyone !== undefined;
  const [all, people] = await Promise.all([listEnquiries(db), staffNames(db)]);
  return (
    <>
      <h1>Enquiries</h1>
      <EnquiryTabs current="my-day" />
      <p className="admin__help">
        {everyone ? "Everyone's enquiries. " : "Your enquiries, and ones nobody's handling yet. "}
        {everyone ? <Link href="/admin/enquiries/my-day/">Show mine</Link> : <Link href="/admin/enquiries/my-day/?everyone">Show everyone&apos;s</Link>}
      </p>
      <MyDay saved={everyone ? all : mine(all, me)} people={people} now={new Date().getTime()} />
    </>
  );
}
