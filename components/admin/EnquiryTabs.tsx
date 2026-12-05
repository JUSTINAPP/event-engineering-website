import Link from "next/link";
import { KeepFresh } from "./KeepFresh";

const TABS = { "my-day": "My day", "": "Board", list: "List", numbers: "Numbers", templates: "Templates", newsletter: "Newsletter" };

export function EnquiryTabs({ current }: { current?: keyof typeof TABS }) {
  return (
    <nav className="admin__tabs" aria-label="Enquiries">
      <KeepFresh />
      {Object.entries(TABS).map(([path, text]) =>
        path === current ? (
          <span key={path} aria-current="page">
            {text}
          </span>
        ) : (
          <Link key={path} href={`/admin/enquiries/${path && `${path}/`}`}>
            {text}
          </Link>
        ),
      )}
    </nav>
  );
}
