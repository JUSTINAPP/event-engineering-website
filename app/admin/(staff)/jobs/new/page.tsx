import { JobForm } from "@/components/admin/JobForm";
import { requireStaff } from "@/lib/admin/auth";

export const metadata = { title: "New job" };
export const instant = false;

export default async function NewJobPage() {
  await requireStaff();
  return (
    <>
      <h1>New job</h1>
      <JobForm job={null} photos={[]} />
    </>
  );
}
