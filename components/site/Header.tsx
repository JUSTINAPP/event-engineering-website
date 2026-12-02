import Link from "next/link";
import { Suspense } from "react";
import { SITE } from "@/lib/content/site";
import { Nav, NavFallback } from "./Nav";

export function Header() {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link href="/" className="site-header__logo" aria-label={`${SITE.name} home`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={SITE.logo.src} width={SITE.logo.width} height={SITE.logo.height} alt={SITE.name} />
        </Link>
        <Suspense fallback={<NavFallback items={SITE.nav} />}>
          <Nav items={SITE.nav} />
        </Suspense>
      </div>
    </header>
  );
}
