import Link from "next/link";
import { SiteShell } from "@/components/site/SiteShell";

export default function NotFound() {
  return (
    <SiteShell>
      <section className="section">
        <div className="row prose" style={{ textAlign: "center" }}>
          <h1>Page not found</h1>
          <p>The page you were looking for doesn’t exist or has moved.</p>
          <p>
            <Link href="/">Go to the home page</Link> or <Link href="/engineering-portfolio/">browse our portfolio</Link>.
          </p>
        </div>
      </section>
    </SiteShell>
  );
}
