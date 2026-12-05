import { JobForm } from "@/components/admin/JobForm";
import { PageHead } from "@/components/admin/Page";
import { requireStaff } from "@/lib/admin/auth";
import { fieldOptions } from "@/lib/admin/jobs";

export const metadata = { title: "New job" };
export const instant = false;

export default async function NewJobPage() {
  const { db } = await requireStaff();
  const options = await fieldOptions(db);
  return (
    <>
      <PageHead title="New job" help="It stays off the website until you switch on “Show on website”." />
      <JobForm job={null} options={options} photos={[]} />
    </>
  );
}
