import type { SERVICE_SLUGS } from "./config";

/** Kinds of job, as stored in projects.types: the service pages, plus fitouts (which has no service page). */
export type JobType = (typeof SERVICE_SLUGS)[number] | "fitouts";

export const JOB_TYPE_NAMES: Record<JobType, string> = {
  "public-art": "Public art",
  "film-tv": "Film & TV",
  events: "Events",
  "high-risk-works-and-specialist-rigging-design": "High-risk/rigging",
  "project-management": "Project management",
  reporting: "Reporting",
  fitouts: "Fitouts",
};
