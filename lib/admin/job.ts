/** Job fields and checks shared by the /admin screens (browser) and Server Actions. */
import { JOB_TYPE_NAMES, type JobType } from "../content/job-types";
import type { Img } from "../content/types";

export type Details = {
  client: string | null;
  location: string | null;
  year: number | null;
  types: JobType[];
};

export type Job = Details & {
  id: number;
  slug: string;
  path: string;
  title: string;
  start_date: string | null;
  end_date: string | null;
  show_on_website: boolean;
  featured_image: Img | null;
  published_at: string;
};

export const DETAIL_FIELDS = ["client", "location", "year", "types"] as const;
export type DetailField = (typeof DETAIL_FIELDS)[number];

const blank = (v: Details[DetailField]) => v === null || v === "" || (Array.isArray(v) && !v.length);

export const missingDetails = (job: Details): DetailField[] => DETAIL_FIELDS.filter((f) => blank(job[f]));

export const isJobType = (v: unknown): v is JobType => typeof v === "string" && Object.hasOwn(JOB_TYPE_NAMES, v);

/** A photo on the job screen: one already saved, or one just uploaded to jobs/<upload>/ in the media bucket. */
export type PhotoRef = { src: string } | { upload: string; width: number; height: number };

export type SaveState = { status: "idle" | "saved" | "error"; message?: string; errors?: Record<string, string>; /** The change to undo (audit_log.id) */ undo?: number };
