import "server-only";
import type { StaffDb } from "./auth";
import type { Found, Search, SimilarJob } from "./search-types";

/** Runs as the signed-in person: anyone who isn't staff finds nothing. */
export async function searchJobs(db: StaffDb, { q, filters, sort }: Search, max = 500): Promise<Found> {
  const { data, error } = await db.rpc("search_jobs", { q, filters, sort, max_rows: max });
  if (error) throw new Error(`search_jobs: ${error.message}`);
  return data as Found;
}

export async function similarJobs(db: StaffDb, id: number): Promise<SimilarJob[]> {
  const { data, error } = await db.rpc("similar_jobs", { job: id });
  if (error) throw new Error(`similar_jobs: ${error.message}`);
  return data as SimilarJob[];
}
