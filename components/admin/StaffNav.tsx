"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { signOut } from "@/lib/admin/login";
import { isSignedOut } from "@/lib/admin/signed-out";
import { SITE } from "@/lib/content/site";
import { Keys, ShortcutList } from "./Keys";
import { QuickSearch } from "./QuickSearch";
import { useSafetyNets } from "./SafetyNets";

const ICONS = {
  jobs: "M3 8h18v12H3zM9 8V4h6v4M3 13h18",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5",
  day: "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4",
  enquiries: "M4 5h16v12H10l-6 4z",
  more: "M4 7h16M4 12h16M4 17h16",
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Which part of the menu a page belongs to. */
function sectionOf(pathname: string): string {
  const [, , first = "", second] = pathname.split("/");
  if (first === "enquiries" && second === "my-day") return "day";
  if (first === "enquiries" || (first === "history" && second !== "projects")) return "enquiries";
  return { "needs-details": "needs", bin: "bin" }[first] ?? "jobs";
}

/** Shows a page is on its way, if it isn't there straight away. */
function Pending() {
  return <i className="admin__pending" data-on={useLinkStatus().pending || undefined} />;
}

/** The menu: along the top on a computer, and along the bottom on a phone. `due` is how many enquiries need you today. */
export function StaffNav({ due }: { due: ReactNode }) {
  const section = sectionOf(usePathname());
  const router = useRouter();
  const { toast } = useSafetyNets();
  const [open, setOpen] = useState<"search" | "shortcuts" | null>(null);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        setOpen((o) => (o === "search" ? null : "search"));
      } else if (e.key === "?" && !(e.target as HTMLElement).closest("input:not([type=checkbox], [type=radio]), textarea, select, dialog, [contenteditable]")) {
        setOpen("shortcuts");
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const link = (name: string, href: string, children: ReactNode) => (
    <Link href={href} aria-current={section === name ? "page" : undefined}>
      {children}
      <Pending />
    </Link>
  );
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="admin__top">
        <Link href="/admin/" className="admin__logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={SITE.logo.src} width={SITE.logo.width} height={SITE.logo.height} alt={`${SITE.name} staff`} />
        </Link>
        <nav aria-label="Staff" className="admin__menu">
          {link("jobs", "/admin/", "Jobs")}
          {link("needs", "/admin/needs-details/", "Needs details")}
          {link("day", "/admin/enquiries/my-day/", <>My day {due}</>)}
          {link("enquiries", "/admin/enquiries/", "Enquiries")}
        </nav>
        <div className="admin__tools">
          <button type="button" className="admin__find" onClick={() => setOpen("search")}>
            <Icon name="search" /> Search <Keys keys="Mod K" />
          </button>
          <Link href="/admin/jobs/new/" className="admin__new">
            New job
          </Link>
          <button type="button" className="admin__open" popoverTarget="admin-more">
            <Icon name="more" /> More
          </button>
        </div>
      </header>
      <nav aria-label="Staff" className="admin__bar">
        {link("jobs", "/admin/", <><Icon name="jobs" /> Jobs</>)}
        <button type="button" onClick={() => setOpen("search")}>
          <Icon name="search" /> Search
        </button>
        {link("day", "/admin/enquiries/my-day/", <><Icon name="day" /> My day {due}</>)}
        {link("enquiries", "/admin/enquiries/", <><Icon name="enquiries" /> Enquiries</>)}
        <button type="button" popoverTarget="admin-more">
          <Icon name="more" /> More
        </button>
      </nav>
      <div id="admin-more" popover="auto" className="admin__more" onClick={(e) => e.currentTarget.hidePopover()}>
        <Link href="/admin/needs-details/" className="admin__phone">
          Needs details
        </Link>
        <Link href="/admin/bin/">Bin</Link>
        <a href="/admin/export/" download onClick={() => toast({ message: "Getting your export ready. It downloads by itself." })}>
          Export everything
        </a>
        <button type="button" className="admin__computer" onClick={() => setOpen("shortcuts")}>
          Keyboard shortcuts <Keys keys="?" />
        </button>
        <a href="/" target="_blank">
          View the website
        </a>
        <form
          action={() =>
            signOut().catch((e) => {
              // Already signed out
              if (isSignedOut(e)) router.push("/admin/login/");
              else throw e;
            })
          }
        >
          <button type="submit" data-leaves>
            Sign out
          </button>
        </form>
      </div>
      <QuickSearch open={open === "search"} onClose={() => setOpen(null)} />
      {open === "shortcuts" && <ShortcutList onClose={() => setOpen(null)} />}
    </>
  );
}
