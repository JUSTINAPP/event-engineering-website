"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { changeMany, saveFilter } from "@/lib/admin/enquiry-actions";
import type { SavedFilter } from "@/lib/admin/enquiries";
import { daysUntil, enquiryName, eventDate, eventIn, isOpen, money, shortDate, STAGE_KEYS, STAGES, sydneyDate, waiting, type Enquiry, type Person } from "@/lib/admin/enquiry";
import { moveToBin, type Result } from "@/lib/admin/undo";
import { PROJECT_TYPES } from "@/lib/forms/validate";
import { Dialog, DialogButtons } from "./Dialog";
import { Empty } from "./Page";
import { useSafetyNets } from "./SafetyNets";
import { FAILED, PersonMenu, StageMenu, useEnquiries, useShortcuts } from "./useEnquiries";

type Props = { saved: Enquiry[]; people: Person[]; filters: SavedFilter[]; now: number };

/** Every enquiry, with filters and sorting kept in the address, so Back, reload and saved filters all work. */
export function EnquiryTable({ saved, people, filters, now }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const { toast, ask } = useSafetyNets();
  const { enquiries, save, move, dialog } = useEnquiries(saved);
  const params = useSearchParams();
  useShortcuts(root);
  const [picked, setPicked] = useState<string[]>([]);
  const [naming, setNaming] = useState(false);
  const [pending, start] = useTransition();
  const today = sydneyDate(new Date(now));

  const get = (key: string) => params.get(key) ?? "";
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    window.history.replaceState(null, "", next.size ? `?${next}` : window.location.pathname);
  };

  const names = new Map(people.map((p) => [p.user_id, p.name]));
  const columns: Record<string, { label: string; value: (e: Enquiry) => string | number }> = {
    name: { label: "Name", value: enquiryName },
    client: { label: "Client", value: (e) => e.client ?? e.company ?? "" },
    type: { label: "Type", value: (e) => (e.type ? (PROJECT_TYPES[e.type] ?? e.type) : "") },
    status: { label: "Status", value: (e) => STAGE_KEYS.indexOf(e.stage) },
    who: { label: "Handled by", value: (e) => names.get(e.assigned_to ?? "") ?? "" },
    follow: { label: "Follow-up", value: (e) => e.follow_up_on ?? "" },
    event: { label: "Event", value: (e) => eventDate(e) ?? "" },
    quote: { label: "Quote", value: (e) => e.quote_value ?? "" },
    received: { label: "Received", value: (e) => e.created_at },
  };
  // "-received" is newest first
  const sort = get("sort") || "-received";
  const down = sort.startsWith("-");
  const by = columns[sort.replace("-", "")] ? sort.replace("-", "") : "received";

  const status = get("status") || "open";
  const q = get("q").toLowerCase().split(/\s+/).filter(Boolean);
  const rows = enquiries
    .filter((e) => {
      const event = eventDate(e);
      const inDays = event ? daysUntil(event, today) : -1;
      const text = [e.name, e.email, e.phone, e.phone?.replace(/\s/g, ""), e.company, e.client, e.preview].join(" ").toLowerCase();
      return (
        (status === "all" || (status === "open" ? isOpen(e) : e.stage === status)) &&
        (!get("who") || (get("who") === "nobody" ? !e.assigned_to : e.assigned_to === get("who"))) &&
        (!get("type") || e.type === get("type")) &&
        (!get("event") || (inDays >= 0 && inDays <= Number(get("event")))) &&
        q.every((w) => text.includes(w))
      );
    })
    .sort((a, b) => {
      const [x, y] = [columns[by].value(a), columns[by].value(b)];
      // Blanks last, whichever way it's sorted
      if (x === "" || y === "") return Number(x === "") - Number(y === "");
      return (typeof x === "number" ? x - Number(y) : x.localeCompare(String(y), "en-AU")) * (down ? -1 : 1);
    });
  // Only what's showing can be changed
  const chosen = rows.filter((e) => picked.includes(e.id)).map((e) => e.id);

  const run = (action: () => Promise<Result>) =>
    start(async () => {
      const result = await action().catch(() => FAILED);
      toast(result);
      if (result.ok) start(() => setPicked([]));
    });

  const menu = (key: string, label: string, choices: Record<string, string>, blank = label) => (
    <select aria-label={label} data-on={!!get(key) || undefined} value={get(key)} onChange={(e) => set(key, e.target.value)}>
      <option value="">{blank}</option>
      {Object.entries(choices).map(([v, text]) => (
        <option key={v} value={v}>
          {text}
        </option>
      ))}
    </select>
  );

  return (
    <div ref={root} className="admin__search">
      <input type="search" aria-label="Find an enquiry" placeholder="Name, company, email or phone…" value={get("q")} onChange={(e) => set("q", e.target.value)} />
      <div className="admin__filters">
        {menu("status", "Status", { all: "Open and closed", ...STAGES }, "Open")}
        {menu("who", "Handled by", { nobody: "Nobody yet", ...Object.fromEntries(names) })}
        {menu("type", "Type", PROJECT_TYPES)}
        {menu("event", "Event date", { 14: "Event in 14 days", 30: "Event in 30 days", 90: "Event in 90 days" })}
        {params.size > 0 && (
          <button type="button" className="admin__link" onClick={() => setNaming(true)}>
            Save this filter
          </button>
        )}
      </div>
      {filters.length > 0 && (
        <p className="admin__saved">
          Saved filters
          {filters.map((f) => (
            <span key={f.id}>
              <Link href={`/admin/enquiries/list/?${f.query}`}>{f.name}</Link>
              <button type="button" className="admin__link" aria-label={`Remove the filter ${f.name}`} disabled={pending} onClick={() => run(() => moveToBin("saved_filters", String(f.id)))}>
                ✕
              </button>
            </span>
          ))}
        </p>
      )}
      <div className="admin__bulk" role="status">
        {chosen.length ? (
          <>
            {chosen.length} chosen
            <select
              aria-label="Assign them to"
              value=""
              disabled={pending}
              onChange={(e) => run(() => changeMany(chosen, { assigned_to: e.target.value === "nobody" ? null : e.target.value }))}
            >
              <option value="">Assign to…</option>
              {people.map((p) => (
                <option key={p.user_id} value={p.user_id}>
                  {p.name}
                </option>
              ))}
              <option value="nobody">Nobody</option>
            </select>
            <button
              type="button"
              className="admin__link admin__danger"
              disabled={pending}
              onClick={async () => {
                const many = chosen.length === 1 ? "this enquiry" : `these ${chosen.length} enquiries`;
                if (await ask({ title: `Move ${many} to the bin?`, text: "You can restore them for 30 days.", yes: "Move to bin", danger: true })) run(() => changeMany(chosen, "bin"));
              }}
            >
              Move to bin
            </button>
          </>
        ) : (
          `${rows.length} ${rows.length === 1 ? "enquiry" : "enquiries"}`
        )}
      </div>
      {!rows.length && (
        <Empty title="No enquiries match">
          <p>{enquiries.length ? "Try fewer words, or look at closed ones too." : "New enquiries from the website show up here."}</p>
          {enquiries.length > 0 && (
            <button type="button" className="admin__quiet" onClick={() => window.history.replaceState(null, "", "?status=all")}>
              Show every enquiry
            </button>
          )}
        </Empty>
      )}
      <div className="admin__scroll" hidden={!rows.length}>
        <table className="admin__table">
          <thead>
            <tr>
              <th>
                <label className="admin__pick">
                  <input
                    type="checkbox"
                    aria-label="Choose them all"
                    checked={rows.length > 0 && chosen.length === rows.length}
                    onChange={(e) => setPicked(e.target.checked ? rows.map((r) => r.id) : [])}
                  />
                </label>
              </th>
              {Object.entries(columns).map(([key, c]) => (
                <th key={key} aria-sort={by !== key ? "none" : down ? "descending" : "ascending"}>
                  <button type="button" className="admin__link" onClick={() => set("sort", by === key && !down ? `-${key}` : key)}>
                    {c.label} {by === key && <span aria-hidden>{down ? "↓" : "↑"}</span>}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => {
              const event = eventIn(e, today);
              return (
                <tr key={e.id} data-enquiry={e.id}>
                  <td>
                    <label className="admin__pick">
                      <input
                        type="checkbox"
                        aria-label={`Choose ${enquiryName(e)}`}
                        checked={picked.includes(e.id)}
                        onChange={(ev) => setPicked((all) => (ev.target.checked ? [...all, e.id] : all.filter((x) => x !== e.id)))}
                      />
                    </label>
                  </td>
                  <td>
                    <Link href={`/admin/enquiries/${e.id}/`}>{enquiryName(e)}</Link>
                  </td>
                  <td>{columns.client.value(e)}</td>
                  <td>{columns.type.value(e)}</td>
                  <td>
                    <StageMenu enquiry={e} onMove={move} />
                  </td>
                  <td>
                    <PersonMenu enquiry={e} people={people} onSave={save} />
                  </td>
                  <td data-label="Follow up" data-flag={e.follow_up_on && e.follow_up_on < today ? "red" : undefined}>
                    {e.follow_up_on && shortDate(e.follow_up_on)}
                  </td>
                  <td data-label="Event" data-flag={event?.soon ? "red" : undefined} title={event ? shortDate(eventDate(e)!) : undefined}>
                    {event?.text.replace("Event ", "")}
                  </td>
                  <td data-label="Quote">{e.quote_value !== null && money(e.quote_value)}</td>
                  <td data-label="Received" data-flag={waiting(e, now)?.late ? "amber" : undefined}>
                    {shortDate(e.created_at)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {dialog}
      {naming && (
        <Dialog title="Save this filter" onCancel={() => setNaming(false)}>
          <form
            className="admin__form"
            onSubmit={(e) => {
              e.preventDefault();
              const name = String(new FormData(e.currentTarget).get("name"));
              setNaming(false);
              run(() => saveFilter(name, params.toString()));
            }}
          >
            <label>
              Name
              <input name="name" required maxLength={80} />
            </label>
            <p className="admin__help">Everyone on staff will see it.</p>
            <DialogButtons yes="Save" onCancel={() => setNaming(false)} />
          </form>
        </Dialog>
      )}
    </div>
  );
}
