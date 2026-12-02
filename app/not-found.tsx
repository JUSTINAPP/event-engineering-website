import Link from "next/link";

export default function NotFound() {
  return (
    <section className="section">
      <div className="container prose">
        <h1>Page not found</h1>
        <p>The page you were looking for doesn’t exist or has moved.</p>
        <p>
          <Link href="/">Go to the home page</Link> or <Link href="/engineering-portfolio/">browse our portfolio</Link>.
        </p>
      </div>
    </section>
  );
}
