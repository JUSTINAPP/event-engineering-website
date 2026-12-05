import Link from "next/link";
import { notFound } from "next/navigation";
import { WpImage } from "@/components/WpImage";
import { CountOpen } from "@/components/finder/CountOpen";
import { SITE } from "@/lib/content/site";
import { sharePage } from "@/lib/finder/shares";

export const metadata = { title: "Projects from Event Engineering" };
export const instant = false;

/** What a Project Finder link opens (docs/stage-2.md 12–17). proxy.ts has already sent 404 for dead links. */
export default async function SharePage({ params }: PageProps<"/share/[code]">) {
  const { code } = await params;
  const page = await sharePage(code);
  if (!page) notFound();
  return (
    <main id="main" className="share__main">
      <header className="share__head">
        <Link href="/">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={SITE.logo.src} width={SITE.logo.width} height={SITE.logo.height} alt={SITE.name} />
        </Link>
      </header>
      <h1>Projects from {SITE.name}</h1>
      {page.note && <p className="share__note">{page.note}</p>}
      {page.jobs.length === 0 ? (
        <p className="share__gone">These projects are no longer available. Please get in touch and we&rsquo;ll send you others.</p>
      ) : (
        <ul className="share__jobs">
          {page.jobs.map((job) => (
            <li key={job.path}>
              {job.image && <WpImage image={job.image} sizes="(min-width: 720px) 680px, 100vw" />}
              <h2>{job.title}</h2>
              {job.excerpt && <p>{job.excerpt}</p>}
              <Link href={job.path}>
                See the full project<span className="visually-hidden">: {job.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <footer className="share__contact">
        <h2>Talk to us</h2>
        <p>
          <a href={`tel:${SITE.phone.replace(/\s/g, "")}`}>{SITE.phone}</a>
          <br />
          <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
        </p>
        <Link href="/contact-us/">Contact us</Link>
      </footer>
      <CountOpen code={code} />
    </main>
  );
}
