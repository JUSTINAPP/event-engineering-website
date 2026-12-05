"use client";

import { useEffect, useState, useTransition } from "react";
import { markReplied } from "@/lib/admin/enquiry-actions";
import type { PastJob, Template } from "@/lib/admin/enquiries";
import { fillTemplate, finishReply, type Enquiry } from "@/lib/admin/enquiry";
import { facetName } from "@/lib/admin/search-types";
import { PROJECT_TYPES } from "@/lib/forms/validate";
import { useSafetyNets, useUnsaved } from "./SafetyNets";
import { failed } from "./useEnquiries";

type Props = { enquiry: Enquiry; templates: Template[]; /** The past jobs most like this enquiry */ similar: PastJob[]; me: string; /** The website's address */ site: string };

/** Write a reply from a template and past jobs, and copy it. Nothing here sends anything. */
export function ReplyPanel({ enquiry, templates, similar, me, site }: Props) {
  const { toast, ask } = useSafetyNets();
  const [text, setText] = useState("");
  const [typed, setTyped] = useState(false);
  /** Typed but not copied yet */
  const [, setDirty] = useUnsaved();
  const [ticked, setTicked] = useState<PastJob[]>([]);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<PastJob[] | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!q.trim()) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/past-jobs/?${new URLSearchParams({ enquiry: enquiry.id, q })}`, { signal: stop.signal });
        if (res.ok) setFound(await res.json());
      } catch (e) {
        if (!stop.signal.aborted) console.error(e);
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [q, enquiry.id]);

  const links = (jobs: PastJob[]) => jobs.map((j) => `• ${j.title}: ${site}${j.path}`).join("\n");

  async function copy(reply: string) {
    try {
      await navigator.clipboard.writeText(finishReply(reply));
      setDirty(false);
      toast({ message: "Copied. Paste it into your email." });
    } catch {
      toast({ message: "Your browser wouldn't copy it. Select the text and copy it yourself.", ok: false });
    }
  }

  async function pick(t: Template) {
    if (typed && !(await ask({ title: "Replace what you’ve written?", yes: "Replace it", danger: true }))) return;
    const filled = fillTemplate(t.body, enquiry, enquiry.type && enquiry.type !== "other" ? PROJECT_TYPES[enquiry.type] : null, me);
    const reply = ticked.length ? filled.replace("{jobs}", () => links(ticked)) : filled;
    setText(reply);
    setTyped(false);
    await copy(reply);
  }

  function tick(job: PastJob) {
    const next = ticked.some((j) => j.id === job.id) ? ticked.filter((j) => j.id !== job.id) : [...ticked, job];
    const [old, now] = [links(ticked), links(next)];
    setTicked(next);
    setText((t) => {
      if (old && t.includes(old)) return t.replace(old, () => now || "{jobs}");
      if (!now) return t;
      return t.includes("{jobs}") ? t.replace("{jobs}", () => now) : `${t.trim()}\n\n${now}`.trim();
    });
  }

  const shown = q.trim() && found ? found : similar;
  return (
    <section className="admin__card admin__reply">
      <h2>Reply</h2>
      {templates.length > 0 && (
        <div className="admin__chips">
          {templates.map((t) => (
            <button key={t.id} type="button" className="admin__chip" title="Fills in this template and copies it" onClick={() => pick(t)}>
              {t.name}
            </button>
          ))}
        </div>
      )}
      <fieldset>
        <legend>Similar past jobs. Tick two or three to add their links.</legend>
        <ul className="admin__past">
          {[...ticked.filter((t) => !shown.some((j) => j.id === t.id)), ...shown].map((j) => (
            <li key={j.id}>
              <label>
                <input type="checkbox" checked={ticked.some((t) => t.id === j.id)} onChange={() => tick(j)} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {j.image ? <img src={j.image} alt="" loading="lazy" /> : <span className="admin__noimage" />}
                <span>
                  {j.title}
                  <small>{[...j.shared.map((s) => (s.includes(":") ? facetName(s) : `“${s}”`)), j.year].filter(Boolean).join(" · ")}</small>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <input type="search" aria-label="Find other past jobs" placeholder="Find other past jobs…" value={q} onChange={(e) => setQ(e.target.value)} />
        {q.trim() && found?.length === 0 && <p className="admin__help">No jobs on the website match that.</p>}
      </fieldset>
      <textarea
        data-key="reply"
        aria-label="Your reply"
        rows={text ? 12 : 3}
        placeholder="Pick a template above, or write your own"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setTyped(!!e.target.value);
          setDirty(!!e.target.value.trim());
        }}
      />
      <div className="admin__save">
        <button type="button" disabled={!finishReply(text)} onClick={() => copy(text)}>
          Copy reply
        </button>
        <button type="button" className="admin__quiet" disabled={pending} onClick={() => start(async () => toast(await markReplied(enquiry.id).catch(failed)))}>
          {pending ? "Saving…" : "I’ve sent it"}
        </button>
      </div>
    </section>
  );
}
