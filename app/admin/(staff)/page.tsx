import { JobList } from "@/components/admin/JobList";
import { PageHead } from "@/components/admin/Page";
import { requireStaff } from "@/lib/admin/auth";
import { searchJobs } from "@/lib/admin/search";
import { fromParams } from "@/lib/admin/search-types";

export const metadata = { title: "Jobs" };
export const instant = false;

export default async function JobsPage({ searchParams }: PageProps<"/admin">) {
  const { db } = await requireStaff();
  const params = new URLSearchParams(Object.entries(await searchParams).flatMap(([k, v]) => [v ?? []].flat().map((x) => [k, x])));
  return (
    <>
      <PageHead title="Jobs" />
      <JobList initial={await searchJobs(db, fromParams(params))} />
    </>
  );
}
