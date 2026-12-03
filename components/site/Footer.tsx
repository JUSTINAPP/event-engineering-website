import Link from "next/link";
import { cacheLife } from "next/cache";
import { SITE } from "@/lib/content/site";

async function Year() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

const ICONS: Record<string, React.ReactNode> = {
  Instagram: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="17.3" cy="6.7" r="1.2" fill="currentColor" />
    </svg>
  ),
  Facebook: (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path fill="currentColor" d="M13.5 21v-8h2.7l.4-3.2h-3.1V7.8c0-.9.3-1.5 1.6-1.5h1.7V3.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.4H7.6V13h2.8v8h3.1z" />
    </svg>
  ),
};

export function Footer() {
  const f = SITE.footer;
  return (
    <footer className="site-footer">
      <div className="site-footer__badges">
        {f.accreditations.map((a) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={a.src} src={a.src} width={a.width} height={a.height} alt={a.alt} loading="lazy" />
        ))}
      </div>
      <div className="site-footer__main">
        <div className="site-footer__about">
          <Link href="/" aria-label={`${SITE.name} home`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="site-footer__logo" src={SITE.logo.src} width={SITE.logo.width} height={SITE.logo.height} alt={SITE.name} loading="lazy" />
          </Link>
          <p>{f.about}</p>
          <ul className="site-footer__social">
            {f.social.map((s) => (
              <li key={s.href}>
                <a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={`Follow on ${s.label}`}>
                  {ICONS[s.label]}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <nav aria-label="Footer">
          <h3>Links</h3>
          <ul>
            {f.links.map((l) => (
              <li key={l.href}>
                <Link href={l.href}>{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h3>
            <Link href="/contact-us/">Contact us</Link>
          </h3>
          <p>{f.contactAddress}</p>
          <p>
            <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
          </p>
          <p>
            <a href={`tel:${SITE.phone.replace(/\s/g, "")}`}>{SITE.phone}</a>
          </p>
        </div>
      </div>
      <div className="site-footer__legal">
        <span>
          Copyright © <Year />
        </span>
        <Link href="/privacy-policy/">Privacy Policy</Link>
      </div>
    </footer>
  );
}
