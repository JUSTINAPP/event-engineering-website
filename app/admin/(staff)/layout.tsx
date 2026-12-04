import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/lib/admin/login";

/** Menu for signed-in staff. Each page checks who's signed in (requireStaff). */
export default function StaffLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <nav className="admin__nav" aria-label="Staff">
        <Link href="/admin/">Jobs</Link>
        <Link href="/admin/needs-details/">Needs details</Link>
        <Link href="/admin/enquiries/">Enquiries</Link>
        <Link href="/admin/jobs/new/" className="admin__new">
          New job
        </Link>
        <form action={signOut}>
          <button type="submit" className="admin__link">
            Sign out
          </button>
        </form>
      </nav>
      <main className="admin__main">{children}</main>
    </>
  );
}
