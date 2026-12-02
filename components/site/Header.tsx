import Link from "next/link";
import { getServices } from "@/lib/content";
import { SITE } from "@/lib/content/site";

export async function Header() {
  const services = await getServices();
  const nav = SITE.nav.map((item) => ({
    ...item,
    items: item.children === "services" ? services.map((s) => ({ label: s.title, href: s.path })) : [],
  }));

  const links = (mobile: boolean) => (
    <ul className={mobile ? "mobile-nav__list" : "nav__list"}>
      {nav.map((item) => (
        <li key={item.href} className={item.items.length ? "has-children" : undefined}>
          <Link href={item.href}>{item.label}</Link>
          {item.items.length > 0 && (
            <ul className="nav__sub">
              {item.items.map((c) => (
                <li key={c.href}>
                  <Link href={c.href}>{c.label}</Link>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link href="/" className="site-header__logo" aria-label={`${SITE.name} home`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={SITE.logo.src} width={SITE.logo.width} height={SITE.logo.height} alt={SITE.name} />
        </Link>
        <nav className="nav" aria-label="Main">
          {links(false)}
        </nav>
        <details className="mobile-nav">
          <summary aria-label="Menu">Menu</summary>
          <nav aria-label="Main (mobile)">{links(true)}</nav>
        </details>
      </div>
    </header>
  );
}
