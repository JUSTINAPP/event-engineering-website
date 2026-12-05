/** Job fields and checks shared by the /admin screens (browser) and Server Actions. */
import { JOB_TYPE_NAMES, type JobType } from "../content/job-types";
import type { Img } from "../content/types";
import { TAG_FIELDS, type ScaleLimits, type TagField, type Tags } from "./tags";

export type Details = {
  client: string | null;
  location: string | null;
  year: number | null;
  types: JobType[];
};

/** state is for Australia; country is for everywhere else. */
export type Place = { venue: string; suburb: string; state: string; country: string };
export const PLACE_PARTS = ["venue", "suburb", "state", "country"] as const;
export const STATES = ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"];

/** "Carriageworks, Eveleigh, NSW" */
export const placeText = (p: Place) => PLACE_PARTS.map((k) => p[k]).filter(Boolean).join(", ");

export type Job = Details &
  Tags & {
    /** The location in parts. `location` is how the website shows it. */
    places: Place[];
    /** Details staff have checked, so nothing asks about them again. */
    checked: string[];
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

export type FieldName = DetailField | TagField;
/** What the job fields suggest as you type. */
export type FieldOptions = { clients: string[]; materials: string[]; places: Place[]; scale: ScaleLimits };

export const isBlank = (v: unknown) => v === null || v === "" || (Array.isArray(v) && !v.length);

export const missingDetails = (job: Details & { checked: string[] }): DetailField[] => DETAIL_FIELDS.filter((f) => isBlank(job[f]) && !job.checked.includes(f));
export const missingTags = (job: Tags & { checked: string[] }): TagField[] => TAG_FIELDS.filter((f) => isBlank(job[f]) && !job.checked.includes(f));

export const isJobType = (v: unknown): v is JobType => typeof v === "string" && Object.hasOwn(JOB_TYPE_NAMES, v);

/** A photo on the job screen: one already saved, or one just uploaded to jobs/<upload>/ in the media bucket. */
export type PhotoRef = { src: string } | { upload: string; width: number; height: number };

export type SaveState = {
  status: "idle" | "saved" | "error";
  message?: string;
  errors?: Record<string, string>;
  /** The change to undo (audit_log.id) */
  undo?: number;
  /** What's changed since the job was opened, and the latest change (audit_log.id). Nothing was saved. */
  newer?: { changes: string[]; edit: number };
};
