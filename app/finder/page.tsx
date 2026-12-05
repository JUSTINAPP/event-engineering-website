import Link from "next/link";
import { Finder } from "@/components/finder/Finder";
import { requireStaff } from "@/lib/admin/auth";
import { listShares } from "@/lib/finder/shares";

export const instant = false;

export default async function FinderPage() {
  const { db } = await requireStaff();
  const sent = await listShares(db);
  return (
    <main id="main" className="finder__main">
      <header className="finder__head">
        <h1>Project Finder</h1>
        <Link href="/admin/">Staff home</Link>
      </header>
      <p className="finder__intro">Find up to three past projects, add a note, and send one link.</p>
      <Finder sent={sent} />
    </main>
  );
}
