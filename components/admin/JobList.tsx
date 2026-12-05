"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { JOB_TYPE_NAMES, type JobType } from "@/lib/content/job-types";

type Item = {
  id: number;
  title: string;
  client: string | null;
  location: string | null;
  year: number | null;
  types: JobType[];
  draft: boolean;
  gaps: boolean;
  edited: string;
  image?: string;
  clients: string[];
  areas: string[];
};

const FILTERS: { key: string; label: string; of: (j: Item) => string[]; name?: (v: string) => string }[] = [
  { key: "type", label: "Type", of: (j) => j.types, name: (v) => JOB_TYPE_NAMES[v as JobType] },
  { key: "client", label: "Client", of: (j) => j.clients },
  { key: "location", label: "Location", of: (j) => j.areas },
  { key: "year", label: "Year", of: (j) => (j.year ? [String(j.year)] : []) },
];

/** Every job, with search and filters kept in the URL so Back returns to the same list. */
export function JobList({ jobs }: { jobs: Item[] }) {
  const params = useSearchParams();
  const set = (key: string, value: string) => {
    const url = new URL(window.location.href);
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
    window.history.replaceState(null, "", url);
  };

  const words = (params.get("q") ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const shown = jobs.filter((j) => {
    const text = [j.title, j.client, j.location, j.year].join(" ").toLowerCase();
    return words.every((w) => text.includes(w)) && FILTERS.every(({ key, of }) => !params.get(key) || of(j).includes(params.get(key)!));
  });

  return (
    <>
      <form className="admin__filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <label>
          Search
          <input type="search" defaultValue={params.get("q") ?? ""} onChange={(e) => set("q", e.target.value)} />
        </label>
        {FILTERS.map(({ key, label, of, name = (v: string) => v }) => {
          const options = [...new Set(jobs.flatMap(of))].sort((a, b) => name(a).localeCompare(name(b), "en-AU"));
          if (key === "year") options.reverse();
          return (
            <label key={key}>
              {label}
              <select value={params.get(key) ?? ""} onChange={(e) => set(key, e.target.value)}>
                <option value="">All</option>
                {options.map((v) => (
                  <option key={v} value={v}>
                    {name(v)}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      </form>
      <p role="status">
        {shown.length} {shown.length === 1 ? "job" : "jobs"}
      </p>
      <ul className="admin__jobs">
        {shown.map((j) => (
          <li key={j.id}>
            <Link href={`/admin/jobs/${j.id}/`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {j.image ? <img src={j.image} alt="" loading="lazy" /> : <span className="admin__noimage" />}
              <span>
                <strong>{j.title}</strong>
                <span>{[j.client, j.location, j.year].filter(Boolean).join(" · ")}</span>
                <span className="admin__help">{j.edited}</span>
                {(j.draft || j.gaps) && (
                  <span>
                    {j.draft && <em>Draft</em>} {j.gaps && <em>Needs details</em>}
                  </span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
