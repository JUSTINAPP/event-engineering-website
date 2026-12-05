"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode } from "react";
import type { FullEnquiry, PastJob, Template } from "@/lib/admin/enquiries";
import { addNote, convertToJob } from "@/lib/admin/enquiry-actions";
import { enquiryName, eventDate, type Enquiry, type Person } from "@/lib/admin/enquiry";
import { EnquiryFacts } from "./EnquiryFacts";
import { EnquiryFiles } from "./EnquiryFiles";
import { BinButton } from "./RecordButtons";
import { ReplyPanel } from "./ReplyPanel";
import { useSafetyNets, useUnsaved } from "./SafetyNets";
import { failed, PersonMenu, readMoney, StageMenu, useEnquiries, useShortcuts } from "./useEnquiries";

type Props = {
  saved: Enquiry;
  people: Person[];
  clients: string[];
  /** An existing client this looks like */
  suggestion: string | null;
  job: { id: number; title: string } | null;
  files: Pick<FullEnquiry, "files" | "staff_files">;
  templates: Template[];
  similar: PastJob[];
  me: string;
  site: string;
  now: number;
  message: string | null;
  /** The rest of what the customer sent */
  children: ReactNode;
};

/** Everything staff can do with one enquiry. */
export function EnquiryPanel({ saved, people, clients, suggestion, job, files, templates, similar, me, site, now, message, children }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const { toast } = useSafetyNets();
  const { enquiries, save, move, followedUp, dialog } = useEnquiries([saved]);
  const [enquiry] = enquiries;
  const id = enquiry.id;
  useShortcuts(root, true);
  const isClient = clients.some((c) => c.toLowerCase() === enquiry.client?.toLowerCase());

  // Saved when you leave the field: typing a date sends a change for every digit
  const date = (label: string, key: "follow_up_on" | "event_on", value: string | null, name?: string) => (
    <label>
      {label}
      <input
        key={value}
        data-key={name}
        type="date"
        defaultValue={value ?? ""}
        onBlur={(e) => {
          const next = e.target.value || null;
          if (next !== value && e.target.validity.valid) save(id, { [key]: next });
        }}
      />
    </label>
  );
  return (
    <div ref={root} className="admin__enquiry">
      <div className="admin__card">
        <EnquiryFacts enquiry={enquiry} now={now} />
        {message ? <p className="admin__message">{message}</p> : <p className="admin__help">They didn’t write a message.</p>}
      </div>
      <div className="admin__card admin__controls">
        <label>
          Status
          <StageMenu enquiry={enquiry} onMove={move} />
        </label>
        <label>
          Handled by
          <PersonMenu enquiry={enquiry} people={people} onSave={save} />
        </label>
        <div>
          {date("Follow up on", "follow_up_on", enquiry.follow_up_on, "follow-up")}
          {enquiry.follow_up_on && (
            <button type="button" className="admin__link" onClick={() => followedUp(enquiry)}>
              Done
            </button>
          )}
        </div>
        {date("Event date", "event_on", eventDate(enquiry))}
        <label className="admin__wide">
          Quote, without GST
          <input
            key={enquiry.quote_value}
            inputMode="decimal"
            placeholder="$"
            defaultValue={enquiry.quote_value ?? ""}
            onBlur={(e) => {
              const value = readMoney(e.target.value);
              if (value === enquiry.quote_value) return;
              if (value !== null && !(value >= 0)) toast({ message: "Please enter the quote as an amount, like 12500.", ok: false });
              else save(id, { quote_value: value });
            }}
          />
        </label>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const client = String(new FormData(e.currentTarget).get("client")).trim() || null;
            if (client !== enquiry.client) save(id, { client });
          }}
        >
          <label>
            Client
            <input key={enquiry.client} name="client" list="enquiry-clients" maxLength={200} defaultValue={enquiry.client ?? ""} onBlur={(e) => e.target.form!.requestSubmit()} />
          </label>
          <datalist id="enquiry-clients">
            {clients.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          {isClient && <Link href={`/admin/?${new URLSearchParams({ f: `client:${enquiry.client}` })}`}>See their jobs</Link>}
          {!enquiry.client && suggestion && (
            <button type="button" className="admin__link" onClick={() => save(id, { client: suggestion })}>
              Link to {suggestion}
            </button>
          )}
        </form>
        {job ? <Link href={`/admin/jobs/${job.id}/`}>Job: {job.title}</Link> : <Convert id={id} name={enquiryName(enquiry)} />}
        <EnquiryFiles id={id} sent={files.files} added={files.staff_files} />
        <BinButton table="form_submissions" id={id} name={enquiryName(enquiry)} note="Use this for spam." />
      </div>
      <div>
        {children}
        <ReplyPanel enquiry={enquiry} templates={templates} similar={similar} me={me} site={site} />
        <NoteForm id={id} />
      </div>
      {dialog}
    </div>
  );
}

function Convert({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const { toast, ask } = useSafetyNets();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="admin__quiet"
      disabled={pending}
      onClick={async () => {
        if (!(await ask({ title: `Make a draft job for ${name}?`, text: "It stays off the website until you say so. This enquiry will be marked Won.", yes: "Make the job" }))) return;
        start(async () => {
          const result: Awaited<ReturnType<typeof convertToJob>> = await convertToJob(id).catch(failed);
          toast(result);
          if (result.job) router.push(`/admin/jobs/${result.job}/`);
        });
      }}
    >
      {pending ? "Making a draft job…" : "Convert to job"}
    </button>
  );
}

function NoteForm({ id }: { id: string }) {
  const { toast } = useSafetyNets();
  const [body, setBody] = useState("");
  const [dirty, setDirty] = useUnsaved();
  const [pending, start] = useTransition();
  // Sending the same note again after a bad connection is still the same note
  const sent = useRef({ body: "", request: "" });
  if (dirty !== !!body.trim()) setDirty(!!body.trim());
  const add = () => {
    if (pending) return;
    if (sent.current.body !== body) sent.current = { body, request: crypto.randomUUID() };
    start(async () => {
      const result = await addNote(id, body, sent.current.request).catch(failed);
      toast(result);
      if (!result.ok) return;
      sent.current = { body: "", request: "" };
      start(() => setBody(""));
    });
  };
  return (
    <form
      className="admin__card admin__note"
      onSubmit={(e) => {
        e.preventDefault();
        add();
      }}
    >
      <label>
        Add a note for the team
        <textarea
          data-key="note"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || !(e.metaKey || e.ctrlKey) || !body.trim()) return;
            e.preventDefault();
            add();
          }}
          rows={2}
          maxLength={5000}
          readOnly={pending}
        />
      </label>
      <button type="submit" disabled={pending || !body.trim()}>
        {pending ? "Adding…" : "Add note"}
      </button>
    </form>
  );
}
