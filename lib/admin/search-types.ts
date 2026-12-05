/** Searching jobs: what's shared by the browser and the server. The search itself is search_jobs() in the database. */
import { JOB_TYPE_NAMES, type JobType } from "../content/job-types";
import type { LastEdit } from "./edits";
import { DURATIONS, SCALES, SETTINGS, STRUCTURE_TYPES } from "./tags";

export const SORTS = { best: "Best match", newest: "Newest", oldest: "Oldest", title: "Title" };
export type Sort = keyof typeof SORTS;
export type Search = { q: string; /** Like "structure:suspended" */ filters: string[]; sort: Sort };

export type FoundJob = {
  id: number;
  title: string;
  client: string | null;
  location: string | null;
  year: number | null;
  types: JobType[];
  checked: string[];
  show_on_website: boolean;
  image: string | null;
  /** The part of the description that matched */
  extract: string | null;
  edited: Pick<LastEdit, "at" | "action" | "user_name"> | null;
};
export type Found = { total: number; /** Highlight words starting with these */ words: string[]; counts: Record<string, number>; jobs: FoundJob[] };

export type SimilarJob = { id: number; title: string; year: number | null; image: string | null; shared: string[] };

/** Filters with a few choices, shown as chips. */
export const CHIPS: Record<string, Record<string, string>> = {
  type: JOB_TYPE_NAMES,
  structure: STRUCTURE_TYPES,
  setting: SETTINGS,
  duration: DURATIONS,
  scale: SCALES,
};
export const CHIP_LABELS: Record<string, string> = { type: "Type", structure: "Structure", setting: "Setting", duration: "How long", scale: "Size" };
/** Filters with many choices, shown as menus. */
export const MENUS = { client: "Client", place: "State or country", material: "Material", year: "Year" };

/** "structure:suspended" -> "Suspended" */
export function facetName(facet: string): string {
  const [key, value] = split(facet);
  return CHIPS[key]?.[value] ?? value;
}

const split = (facet: string) => {
  const at = facet.indexOf(":");
  return [facet.slice(0, at), facet.slice(at + 1)];
};

/** One filter's choices, A to Z. */
export const facetsOf = (counts: Record<string, number>, key: string) =>
  Object.entries(counts)
    .map(([facet, count]) => ({ facet, key: split(facet)[0], value: split(facet)[1], count }))
    .filter((f) => f.key === key)
    .sort((a, b) => a.value.localeCompare(b.value, "en-AU", { numeric: true }));

/** A search as a URL's query, and back. */
export function toParams({ q, filters, sort }: Search): URLSearchParams {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  for (const f of filters) params.append("f", f);
  if (sort !== "best") params.set("sort", sort);
  return params;
}
/** What was typed, without the one character the database can't hold. */
export const searchText = (q: string | null) => (q ?? "").replaceAll("\0", "").slice(0, 200);
export function fromParams(params: URLSearchParams): Search {
  const sort = params.get("sort") ?? "";
  return { q: searchText(params.get("q")), filters: params.getAll("f").map((f) => searchText(f)), sort: Object.hasOwn(SORTS, sort) ? (sort as Sort) : "best" };
}
