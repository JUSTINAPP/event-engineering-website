import Link from "next/link";
import { notFound } from "next/navigation";
import { JobForm } from "@/components/admin/JobForm";
import { Empty, PageHead } from "@/components/admin/Page";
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
  // Before the job itself, so the form can never think it has seen a change it hasn't
  const edit = await lastEdit(db, "projects", id);
  const [full, options, similar] = await Promise.all([getJob(db, id), fieldOptions(db), similarJobs(db, id)]);
  if (!full) notFound();
  const { data: enquiry } = await db.from("form_submissions").select("id, name, email").eq("project_id", id).is("deleted_at", null).limit(1).maybeSingle();
  const { sections, wp_path, updated_at, deleted_at, ...job } = full;
  return (
    <>
      <PageHead
        record
        title={job.title}
        help={
          <>
            {lastEdited(edit)}
            {enquiry && (
              <>
                {" "}
                · From <Link href={`/admin/enquiries/${enquiry.id}/`}>{enquiry.name || enquiry.email}’s enquiry</Link>
              </>
            )}
          </>
        }
      >
        {job.show_on_website && !deleted_at && (
          <a href={job.path} target="_blank" className="admin__button admin__quiet">
            View page
          </a>
        )}
      </PageHead>
      <nav className="admin__tabs" aria-label="Record">
        <span aria-current="page">Edit</span>
        <Link href={historyPath("projects", id)}>History</Link>
      </nav>
      {deleted_at ? (
        <Empty title="This job is in the bin">
          <p>Restore it to see or change it.</p>
          <UnbinButton table="projects" id={String(id)} />
        </Empty>
      ) : (
        <div className="admin__split">
          <JobForm key={id} version={updated_at} edit={edit?.id} job={job} options={options} photos={getPhotos(sections)} imported={!!wp_path} />
          <aside>
            <SimilarJobs jobs={similar} />
            <BinButton table="projects" id={String(id)} name={job.title} note={job.show_on_website ? "It will come off the website." : undefined} />
          </aside>
        </div>
      )}
    </>
  );
}
