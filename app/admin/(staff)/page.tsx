import { JobList } from "@/components/admin/JobList";
import { requireStaff } from "@/lib/admin/auth";
import { lastEdits } from "@/lib/admin/edits";
import { missingDetails } from "@/lib/admin/job";
import { listJobs } from "@/lib/admin/jobs";
import { lastEdited } from "@/lib/admin/last-edited";
import { areasOf } from "@/lib/content/areas";

export const metadata = { title: "Jobs" };
export const instant = false;

export default async function JobsPage() {
  const { db } = await requireStaff();
  const all = await listJobs(db);
  const edits = await lastEdits(db, "projects", all.map((j) => j.id));
  const jobs = all.map((j) => ({
    id: j.id,
    title: j.title,
    client: j.client,
    location: j.location,
    year: j.year,
    types: j.types,
    draft: !j.show_on_website,
    edited: lastEdited(edits.get(String(j.id))),
    gaps: missingDetails(j).length > 0,
    image: j.featured_image?.srcSet?.split(" ")[0] || j.featured_image?.src,
    // Several clients are separated by semicolons, as on the portfolio page
    clients: j.client?.split(/;\s*/) ?? [],
    areas: areasOf(j.location),
  }));
  return (
    <>
      <h1>Jobs</h1>
      <JobList jobs={jobs} />
    </>
  );
}
