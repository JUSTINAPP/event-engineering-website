import Link from "next/link";
import { KeepFresh } from "@/components/admin/KeepFresh";
import { MyDay } from "@/components/admin/MyDay";
import { PageHead } from "@/components/admin/Page";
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
      <KeepFresh />
      <PageHead
        title="My day"
        help={
          <>
            {everyone ? "Everyone’s enquiries. " : "Your enquiries, and ones nobody’s handling yet. "}
            {everyone ? <Link href="/admin/enquiries/my-day/">Show mine</Link> : <Link href="/admin/enquiries/my-day/?everyone">Show everyone’s</Link>}
          </>
        }
      />
      <MyDay saved={everyone ? all : mine(all, me)} people={people} now={new Date().getTime()} />
    </>
  );
}
