import Link from "next/link";

export default function NotFound() {
  return (
    <main className="admin__main">
      <h1>Not found</h1>
      <p>
        <Link href="/admin/">Back to jobs</Link>
      </p>
    </main>
  );
}
