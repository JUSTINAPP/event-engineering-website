import Link from "next/link";

/** The two lists on "Needs details". */
export function NeedsTabs({ current }: { current: "details" | "tags" }) {
  const tab = (key: typeof current, href: string, text: string) =>
    key === current ? <span aria-current="page">{text}</span> : <Link href={href}>{text}</Link>;
  return (
    <nav className="admin__tabs" aria-label="Needs details">
      {tab("details", "/admin/needs-details/", "Details")}
      {tab("tags", "/admin/needs-details/tags/", "Tags")}
    </nav>
  );
}
