import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { QuickSearch } from "@/components/admin/QuickSearch";
import { SafetyNets } from "@/components/admin/SafetyNets";
import { getStaff } from "@/lib/admin/auth";
import { listEnquiries } from "@/lib/admin/enquiries";
import { dayGroups, mine } from "@/lib/admin/enquiry";
import { signOut } from "@/lib/admin/login";

/** How many enquiries need this person today. */
async function DueCount() {
  const staff = await getStaff();
  if (!staff) return null;
  const groups = dayGroups(mine(await listEnquiries(staff.db), staff.id), new Date().getTime());
  const count = Object.values(groups).flat().length;
  return count > 0 && <span className="admin__count">{count}</span>;
}

/** Menu for signed-in staff. Each page checks who's signed in (requireStaff). */
export default function StaffLayout({ children }: { children: ReactNode }) {
  return (
    <SafetyNets>
      <nav className="admin__nav" aria-label="Staff">
        <Link href="/admin/">Jobs</Link>
        <QuickSearch />
        <Link href="/admin/needs-details/">Needs details</Link>
        <Link href="/admin/enquiries/my-day/">
          My day{" "}
          <Suspense>
            <DueCount />
          </Suspense>
        </Link>
        <Link href="/admin/enquiries/">Enquiries</Link>
        <Link href="/admin/bin/">Bin</Link>
        <a href="/admin/export/" download>
          Export
        </a>
        <Link href="/admin/jobs/new/" className="admin__new">
          New job
        </Link>
        <form action={signOut}>
          <button type="submit" className="admin__link" data-leaves>
            Sign out
          </button>
        </form>
      </nav>
      <main className="admin__main">{children}</main>
    </SafetyNets>
  );
}
