import { DetailsRow, type Ask } from "@/components/admin/DetailsRow";
import { NeedsTabs } from "@/components/admin/NeedsTabs";
import { requireStaff } from "@/lib/admin/auth";
import { missingTags } from "@/lib/admin/job";
import { fieldOptions, listJobs } from "@/lib/admin/jobs";
import { facetName } from "@/lib/admin/search-types";
import { suggestTags } from "@/lib/admin/tags";

export const metadata = { title: "Needs tags" };
export const instant = false;

const FACETS: Record<string, string> = { structure_types: "structure", settings: "setting", duration: "duration" };

export default async function NeedsTagsPage() {
  const { db } = await requireStaff();
  const [all, options, pages] = await Promise.all([listJobs(db), fieldOptions(db), db.from("job_search").select("project_id, description")]);
  if (pages.error) throw new Error(`job_search: ${pages.error.message}`);
  const descriptions = new Map(pages.data.map((p) => [p.project_id as number, p.description as string]));
  const jobs = all
    .map((job) => {
      const suggested = suggestTags(job.slug, job.title, descriptions.get(job.id) ?? "");
      const asks = missingTags(job).map((field): Ask => {
        const s = suggested[field];
        const label = s && [s.value].flat().map((v) => (FACETS[field] ? facetName(`${FACETS[field]}:${v}`) : v)).join(", ");
        return { field, maybe: s && { value: s.value, label: String(label), why: `“${s.phrase}”` } };
      });
      return { job, asks };
    })
    .filter((j) => j.asks.length)
    .sort((a, b) => a.job.title.localeCompare(b.job.title, "en-AU"));
  return (
    <>
      <h1>Needs details</h1>
      <NeedsTabs current="tags" />
      <p>{jobs.length ? `${jobs.length} ${jobs.length === 1 ? "job" : "jobs"}. Fill in what you know and leave the rest blank.` : "Every job has its tags."}</p>
      <p className="admin__help">“Maybe” is only a guess from the words on the job’s page: tap it to use it.</p>
      <ul className="admin__rows">
        {jobs.map(({ job, asks }) => (
          <li key={job.id}>
            <DetailsRow id={job.id} title={job.title} asks={asks} options={options} />
          </li>
        ))}
      </ul>
    </>
  );
}
