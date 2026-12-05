"use client";

import Link from "next/link";
import { useRef } from "react";
import { dayGroups, enquiryName, QUIET_DAYS, type Enquiry, type Person } from "@/lib/admin/enquiry";
import { PROJECT_TYPES } from "@/lib/forms/validate";
import { EnquiryFacts } from "./EnquiryFacts";
import { Empty } from "./Page";
import { PersonMenu, StageMenu, useEnquiries, useShortcuts } from "./useEnquiries";

/** What needs doing today: follow-ups first, then new enquiries, then any that have gone quiet. */
export function MyDay({ saved, people, now }: { saved: Enquiry[]; people: Person[]; now: number }) {
  const root = useRef<HTMLDivElement>(null);
  const { enquiries, save, move, followedUp, dialog } = useEnquiries(saved);
  const groups = dayGroups(enquiries, now);
  useShortcuts(root);
  return (
    <div ref={root} className="admin__days">
      {Object.values(groups).every((g) => !g.length) && (
        <Empty title="You’re all caught up">
          <p>Nothing needs doing today.</p>
          <Link href="/admin/enquiries/">See all enquiries</Link>
        </Empty>
      )}
      {Object.entries(groups).map(
        ([title, group]) =>
          group.length > 0 && (
            <section key={title} className="admin__day">
              <h2>
                {title} <small>{title === "Gone quiet" ? `nothing for ${QUIET_DAYS} days` : group.length}</small>
              </h2>
              <ul className="admin__cards">
                {group.map((e) => (
                  <li key={e.id} data-enquiry={e.id} className="admin__card">
                    <div>
                      <Link href={`/admin/enquiries/${e.id}/`} className="admin__name">
                        {enquiryName(e)}
                      </Link>
                      <p>
                        {[e.client ?? e.company, e.type && PROJECT_TYPES[e.type]].filter(Boolean).join(" · ")}
                        {e.phone && (
                          <>
                            {" · "}
                            <a href={`tel:${e.phone.replace(/\s/g, "")}`}>{e.phone}</a>
                          </>
                        )}
                      </p>
                      {e.preview && <p className="admin__extract">{e.preview}</p>}
                      <EnquiryFacts enquiry={e} now={now} />
                    </div>
                    <StageMenu enquiry={e} onMove={move} />
                    <PersonMenu enquiry={e} people={people} onSave={save} />
                    {(e.follow_up_on || title === "Gone quiet") && (
                      <button type="button" className="admin__quiet" onClick={() => followedUp(e)}>
                        {e.follow_up_on ? "Done" : "Follow up"}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
      {dialog}
    </div>
  );
}
