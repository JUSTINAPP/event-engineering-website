import Link from "next/link";
import { notFound } from "next/navigation";
import { JobForm } from "@/components/admin/JobForm";
import { BinButton, UnbinButton } from "@/components/admin/RecordButtons";
import { requireStaff } from "@/lib/admin/auth";
import { lastEdit } from "@/lib/admin/edits";
import { fieldOptions, getJob } from "@/lib/admin/jobs";
import { lastEdited } from "@/lib/admin/last-edited";
import { getPhotos } from "@/lib/admin/photos";
import { historyPath } from "@/lib/admin/records";
import { similarJobs } from "@/lib/admin/search";
import { SimilarJobs } from "@/components/admin/SimilarJobs";

export const metadata = { title: "Edit job" };
export const instant = false;

export default async function EditJobPage({ params }: PageProps<"/admin/jobs/[id]">) {
  const { db } = await requireStaff();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id)) notFound();
  const [full, edit, options, similar] = await Promise.all([getJob(db, id), lastEdit(db, "projects", id), fieldOptions(db), similarJobs(db, id)]);
  if (!full) notFound();
  const { data: enquiry } = await db.from("form_submissions").select("id, name, email").eq("project_id", id).is("deleted_at", null).limit(1).maybeSingle();
  const { sections, wp_path, updated_at, deleted_at, ...job } = full;
  return (
    <>
      <h1>{job.title}</h1>
      <nav className="admin__tabs" aria-label="Record">
        <span aria-current="page">Edit</span>
        <Link href={historyPath("projects", id)}>History</Link>
      </nav>
      <p className="admin__help">
        {lastEdited(edit)}
        {enquiry && (
          <>
            {" "}
            · From <Link href={`/admin/enquiries/${enquiry.id}/`}>{enquiry.name || enquiry.email}’s enquiry</Link>
          </>
        )}
      </p>
      {deleted_at ? (
        <>
          <p>This job is in the bin.</p>
          <UnbinButton table="projects" id={String(id)} />
        </>
      ) : (
        <>
          <JobForm key={id} version={updated_at} job={job} options={options} photos={getPhotos(sections)} imported={!!wp_path} />
          <SimilarJobs jobs={similar} />
          <p className="admin__bin">
            <BinButton table="projects" id={String(id)} name={job.title} note={job.show_on_website ? "It will come off the website." : undefined} />
          </p>
        </>
      )}
    </>
  );
}
