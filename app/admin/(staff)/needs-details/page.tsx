import { DetailsRow, type Ask } from "@/components/admin/DetailsRow";
import { NeedsTabs } from "@/components/admin/NeedsTabs";
import { requireStaff } from "@/lib/admin/auth";
import { DETAIL_FIELDS, missingDetails, placeText, type DetailField, type Place } from "@/lib/admin/job";
import { fieldOptions, listJobs } from "@/lib/admin/jobs";
import { JOB_TYPE_NAMES, type JobType } from "@/lib/content/job-types";
import notes from "@/data/job-details.json";
import locations from "@/data/job-locations.json";

export const metadata = { title: "Needs details" };
export const instant = false;

/** Likely answers and questions from the old website (data/job-details.json). */
const entries = notes as Record<string, { guess?: Partial<Record<DetailField, { value: unknown }>>; question?: Partial<Record<DetailField, string>> }>;

function maybe(field: DetailField, value: unknown): Ask["maybe"] {
  if (!value) return undefined;
  if (field === "types") return { value, label: (value as JobType[]).map((t) => JOB_TYPE_NAMES[t]).join(", ") };
  if (field !== "location") return { value, label: String(value) };
  const parts = (locations as Record<string, string[][]>)[String(value)];
  const places = parts?.map(([venue, suburb, state, country]): Place => ({ venue, suburb, state, country }));
  return places && { value: places, label: places.map(placeText).join("; ") };
}

export default async function NeedsDetailsPage() {
  const { db } = await requireStaff();
  const [all, options] = await Promise.all([listJobs(db), fieldOptions(db)]);
  const jobs = all
    .map((job) => {
      const { guess, question } = entries[job.slug] ?? {};
      const missing = missingDetails(job);
      const asks = DETAIL_FIELDS.filter((f) => missing.includes(f) || (question?.[f] && !job.checked.includes(f))).map(
        (field): Ask => ({
          field,
          value: field === "location" ? job.places : job[field],
          question: question?.[field],
          maybe: maybe(field, guess?.[field]?.value),
          help: field === "year" && !guess?.year ? `Page published in ${job.published_at.slice(0, 4)}` : undefined,
        }),
      );
      return { job, asks };
    })
    .filter((j) => j.asks.length)
    .sort((a, b) => a.job.title.localeCompare(b.job.title, "en-AU"));
  return (
    <>
      <h1>Needs details</h1>
      <NeedsTabs current="details" />
      <p>{jobs.length ? `${jobs.length} ${jobs.length === 1 ? "job" : "jobs"}. Fill in what you know and leave the rest blank.` : "Every job has its details."}</p>
      <p className="admin__help">Client is who hired Event Engineering, which isn’t always the artist or the brand. “Maybe” is only a guess: tap it to use it.</p>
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
