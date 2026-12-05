import Link from "next/link";
import { facetName, type SimilarJob } from "@/lib/admin/search-types";

/** Jobs with the most in common with this one, and what they share. */
export function SimilarJobs({ jobs }: { jobs: SimilarJob[] }) {
  if (!jobs.length) return null;
  return (
    <section className="admin__similar">
      <h2>Similar jobs</h2>
      <ul className="admin__jobs">
        {jobs.map((j) => (
          <li key={j.id}>
            <Link href={`/admin/jobs/${j.id}/`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {j.image ? <img src={j.image} alt="" loading="lazy" /> : <span className="admin__noimage" />}
              <span>
                <strong>{j.title}</strong>
                <span>{[...j.shared.map(facetName), j.year].filter(Boolean).join(" · ")}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
