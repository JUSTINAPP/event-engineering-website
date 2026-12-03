"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

type Item = { label: string; href: string };

/** Main menu: inline on desktop, a hamburger dropdown below 981px (as on the live Divi site). */
export function Nav({ items, active }: { items: Item[]; active?: string }) {
  const pathname = usePathname();
  // The menu belongs to the page it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const current = active ?? pathname;
  return <NavMarkup items={items} current={current} open={open} onToggle={() => setOpenOn(open ? null : pathname)} />;
}

/** Static fallback (no active item) while the pathname is unknown during prerendering. */
export function NavFallback({ items }: { items: Item[] }) {
  return <NavMarkup items={items} />;
}

function NavMarkup({ items, current, open, onToggle }: { items: Item[]; current?: string; open?: boolean; onToggle?: () => void }) {
  const isActive = (href: string) => !!current && (current === href || (href !== "/" && current.startsWith(href)));
  const list = (className: string) => (
    <ul className={className}>
      {items.map((item) => (
        <li key={item.href}>
          <Link href={item.href} aria-current={isActive(item.href) ? "page" : undefined}>
            {item.label}
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <nav className="nav" aria-label="Main">
        {list("nav__list")}
      </nav>
      <button
        type="button"
        className="nav-toggle"
        aria-expanded={!!open}
        aria-controls="mobile-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={onToggle}
      >
        <span />
        <span />
        <span />
      </button>
      <nav id="mobile-menu" className="mobile-nav" aria-label="Main (mobile)" hidden={!open}>
        {list("mobile-nav__list")}
      </nav>
    </>
  );
}
