import Link from "next/link";
import { cacheLife } from "next/cache";
import { getServices } from "@/lib/content";
import { SITE } from "@/lib/content/site";
import { NewsletterForm } from "../forms/NewsletterForm";

async function Year() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

export async function Footer() {
  const services = await getServices();
  return (
    <footer className="site-footer">
      <div className="container site-footer__grid">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="site-footer__logo" src={SITE.logo.src} width={SITE.logo.width} height={SITE.logo.height} alt={SITE.name} />
          <address>
            {SITE.address}
            <br />
            <a href={`tel:${SITE.phone.replace(/\s/g, "")}`}>{SITE.phone}</a>
            <br />
            <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
          </address>
        </div>
        <nav aria-label="Services">
          <h2>Services</h2>
          <ul>
            {services.map((s) => (
              <li key={s.path}>
                <Link href={s.path}>{s.title}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Company">
          <h2>Company</h2>
          <ul>
            {SITE.nav
              .filter((n) => !n.children)
              .map((n) => (
                <li key={n.href}>
                  <Link href={n.href}>{n.label}</Link>
                </li>
              ))}
            <li>
              <Link href="/careers/">Careers</Link>
            </li>
            <li>
              <Link href="/privacy-policy/">Privacy policy</Link>
            </li>
          </ul>
        </nav>
        <div>
          <h2>Newsletter</h2>
          <NewsletterForm text={SITE.newsletterText} />
        </div>
      </div>
      <div className="container site-footer__legal">
        © <Year /> Event Engineering Pty Ltd
      </div>
    </footer>
  );
}
