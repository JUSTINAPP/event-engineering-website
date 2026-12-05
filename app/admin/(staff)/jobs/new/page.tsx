import { JobForm } from "@/components/admin/JobForm";
import { requireStaff } from "@/lib/admin/auth";
import { fieldOptions } from "@/lib/admin/jobs";

export const metadata = { title: "New job" };
export const instant = false;

export default async function NewJobPage() {
  const { db } = await requireStaff();
  const options = await fieldOptions(db);
  return (
    <>
      <h1>New job</h1>
      <JobForm job={null} options={options} photos={[]} />
    </>
  );
}
