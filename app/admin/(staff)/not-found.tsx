import Link from "next/link";
import { Empty } from "@/components/admin/Page";

export default function NotFound() {
  return (
    <Empty title="We can’t find that">
      <p>It may have been deleted for good, or the link might be wrong.</p>
      <Link href="/admin/" className="admin__button">
        Back to jobs
      </Link>
    </Empty>
  );
}
