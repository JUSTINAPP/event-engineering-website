import { notFound } from "next/navigation";
import { JobForm } from "@/components/admin/JobForm";
import { requireStaff } from "@/lib/admin/auth";
import { getJob } from "@/lib/admin/jobs";
import { getPhotos } from "@/lib/admin/photos";

export const metadata = { title: "Edit job" };
export const instant = false;

export default async function EditJobPage({ params, searchParams }: PageProps<"/admin/jobs/[id]">) {
  const { db } = await requireStaff();
  const id = Number((await params).id);
  const full = Number.isSafeInteger(id) ? await getJob(db, id) : null;
  if (!full) notFound();
  const { sections, wp_path, ...job } = full;
  return (
    <>
      <h1>{job.title}</h1>
      <JobForm key={id} job={job} photos={getPhotos(sections)} imported={!!wp_path} justAdded={"added" in (await searchParams)} />
    </>
  );
}
