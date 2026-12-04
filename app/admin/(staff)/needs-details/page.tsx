import { DetailsRow, type Hints } from "@/components/admin/DetailsRow";
import { requireStaff } from "@/lib/admin/auth";
import { missingDetails } from "@/lib/admin/job";
import { listJobs } from "@/lib/admin/jobs";
import guesses from "@/data/job-details.json";

export const metadata = { title: "Needs details" };
export const instant = false;

/** Likely answers worked out from the old website (data/job-details.json). */
const entries = guesses as Record<string, { guess?: { [K in keyof Hints]: { value: Hints[K] } } }>;

export default async function NeedsDetailsPage() {
  const { db } = await requireStaff();
  const jobs = (await listJobs(db)).filter((j) => missingDetails(j).length).sort((a, b) => a.title.localeCompare(b.title, "en-AU"));
  return (
    <>
      <h1>Needs details</h1>
      <p>
        {jobs.length
          ? `${jobs.length} ${jobs.length === 1 ? "job is" : "jobs are"} missing something. Fill in what you know and leave the rest blank.`
          : "Every job has its details."}
      </p>
      <p className="admin__help">Client is who hired Event Engineering, which isn’t always the artist or the brand. “Maybe” is only a guess: tap it to use it.</p>
      <ul className="admin__rows">
        {jobs.map((j) => {
          const guess = entries[j.slug]?.guess;
          const hints: Hints = { client: guess?.client?.value, location: guess?.location?.value, year: guess?.year?.value, types: guess?.types?.value };
          return (
            <li key={j.id}>
              <DetailsRow id={j.id} title={j.title} missing={missingDetails(j)} hints={hints} published={j.published_at.slice(0, 4)} />
            </li>
          );
        })}
      </ul>
    </>
  );
}
