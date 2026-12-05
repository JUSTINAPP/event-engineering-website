"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { enquiryName, STAGE_KEYS, STAGES, type Enquiry, type Person, type Stage } from "@/lib/admin/enquiry";
import { PROJECT_TYPES } from "@/lib/forms/validate";
import { EnquiryFacts } from "./EnquiryFacts";
import { PersonMenu, StageMenu, useEnquiries, useShortcuts } from "./useEnquiries";

type Props = { saved: Enquiry[]; people: Person[]; /** Ids of enquiries from people who've sent more than one */ repeats: string[]; now: number };

/** What needs attention first: the longest wait in New, then the next follow-up. Closed ones are newest first. */
function inOrder(stage: Stage, enquiries: Enquiry[]): Enquiry[] {
  const here = enquiries.filter((e) => e.stage === stage);
  if (stage === "new") return here.sort((a, b) => a.created_at.localeCompare(b.created_at));
  if (stage === "won" || stage === "lost") return here;
  return here.sort((a, b) => (a.follow_up_on ?? "9").localeCompare(b.follow_up_on ?? "9"));
}

/** Drag enquiries between statuses with a mouse; the menus work everywhere. */
export function EnquiryBoard({ saved, people, repeats, now }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const { enquiries, save, move, dialog } = useEnquiries(saved);
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  /** Phones show one status at a time */
  const [shown, setShown] = useState<Stage>("new");
  useShortcuts(root);
  return (
    <div ref={root}>
      <div className="admin__stages" role="group" aria-label="Show">
        {STAGE_KEYS.map((stage) => (
          <button key={stage} type="button" className="admin__chip" aria-pressed={shown === stage} onClick={() => setShown(stage)}>
            {STAGES[stage]} <small>{enquiries.filter((e) => e.stage === stage).length}</small>
          </button>
        ))}
      </div>
      <div className="admin__board">
        {STAGE_KEYS.map((stage) => {
          const here = inOrder(stage, enquiries);
          return (
            <section
              key={stage}
              aria-label={STAGES[stage]}
              data-shown={shown === stage || undefined}
              data-over={(dragged && over === stage) || undefined}
              onDragOver={(e) => {
                if (!dragged) return;
                e.preventDefault();
                setOver(stage);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const enquiry = enquiries.find((x) => x.id === dragged);
                setDragged(null);
                if (enquiry) move(enquiry, stage);
              }}
            >
              <h2>
                {STAGES[stage]} <small>{here.length}</small>
              </h2>
              {!here.length && <p className="admin__help">None right now</p>}
              <ul>
                {here.map((e) => (
                  <li
                    key={e.id}
                    data-enquiry={e.id}
                    data-dragged={dragged === e.id || undefined}
                    draggable
                    onDragStart={(ev) => {
                      ev.dataTransfer.effectAllowed = "move";
                      ev.dataTransfer.setData("text/plain", enquiryName(e));
                      setDragged(e.id);
                    }}
                    onDragEnd={() => setDragged(null)}
                  >
                    <Link href={`/admin/enquiries/${e.id}/`} draggable={false}>
                      {enquiryName(e)}
                    </Link>
                    <p>{[e.client ?? e.company, e.type && PROJECT_TYPES[e.type], repeats.includes(e.id) && "Repeat contact"].filter(Boolean).join(" · ")}</p>
                    {e.preview && <p className="admin__extract">{e.preview}</p>}
                    <EnquiryFacts enquiry={e} now={now} />
                    <div className="admin__pair">
                      <StageMenu enquiry={e} onMove={move} />
                      <PersonMenu enquiry={e} people={people} onSave={save} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {dialog}
    </div>
  );
}
