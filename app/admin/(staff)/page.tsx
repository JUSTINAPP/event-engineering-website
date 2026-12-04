import { JobList } from "@/components/admin/JobList";
import { requireStaff } from "@/lib/admin/auth";
import { missingDetails } from "@/lib/admin/job";
import { listJobs } from "@/lib/admin/jobs";
import { areasOf } from "@/lib/content/areas";

export const metadata = { title: "Jobs" };
export const instant = false;

export default async function JobsPage() {
  const { db } = await requireStaff();
  const jobs = (await listJobs(db)).map((j) => ({
    id: j.id,
    title: j.title,
    client: j.client,
    location: j.location,
    year: j.year,
    types: j.types,
    draft: !j.show_on_website,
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
