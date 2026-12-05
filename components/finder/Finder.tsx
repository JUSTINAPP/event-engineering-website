"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useSafetyNets } from "@/components/admin/SafetyNets";
import { makeShare } from "@/lib/finder/actions";
import type { SentShare } from "@/lib/finder/shares";
import type { Found, FoundJob } from "@/lib/admin/search-types";
import { moveToBin } from "@/lib/admin/undo";

export const MAX_PICKS = 3;
const WAIT_MS = 300;
const RESULTS = 24;

/** "6 Dec, 2:15 pm", in Sydney time wherever the phone is. */
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-AU", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Australia/Sydney" });

const linkTo = (code: string) => `${window.location.origin}/share/${code}/`;

/** Share with the phone's share sheet, or copy where there isn't one. True if it was shared or copied. */
async function send(url: string, title: string): Promise<"shared" | "copied" | null> {
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
      return "shared";
    } catch (e) {
      // Closed without choosing: not a failure
      if ((e as Error).name === "AbortError") return null;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return null;
  }
}

function useSearch(q: string) {
  const [found, setFound] = useState<Found | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!q.trim()) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      setState("busy");
      try {
        const res = await fetch(`/api/search/?${new URLSearchParams({ q, max: String(RESULTS) })}`, { signal: stop.signal });
        if (!res.ok) throw new Error(String(res.status));
        setFound(await res.json());
        setState("idle");
      } catch (e) {
        if (!stop.signal.aborted && e) setState("failed");
      }
    }, now ? 0 : WAIT_MS);
    return () => {
      stop.abort();
      clearTimeout(timer);
    };
  }, [q, now]);
  // Enter searches straight away
  return { found: q.trim() ? found : null, state, now: () => setNow((n) => n + 1) };
}

export function Finder({ sent }: { sent: SentShare[] }) {
  const [q, setQ] = useState("");
  const { found, state, now } = useSearch(q);
  const [picked, setPicked] = useState<FoundJob[]>([]);
  const [label, setLabel] = useState("");
  const [note, setNote] = useState("");
  const [made, setMade] = useState<{ code: string; title: string } | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, startTransition] = useTransition();
  // One per link, so a retry or a second tap makes the same one
  const request = useRef<string | null>(null);
  const { toast } = useSafetyNets();
  const ids = { q: useId(), label: useId(), note: useId() };

  const toggle = (job: FoundJob) => {
    setProblem("");
    setPicked((p) => (p.some((j) => j.id === job.id) ? p.filter((j) => j.id !== job.id) : p.length < MAX_PICKS ? [...p, job] : p));
  };

  const make = () =>
    startTransition(async () => {
      setProblem("");
      request.current ??= crypto.randomUUID();
      const result = await makeShare(request.current, picked.map((j) => j.id), label, note);
      if (!result.ok) return setProblem(result.message);
      setMade({ code: result.code, title: label || "Projects from Event Engineering" });
    });

  const startAgain = () => {
    request.current = null;
    setMade(null);
    setPicked([]);
    setLabel("");
    setNote("");
    setQ("");
  };

  const share = async (code: string, title: string) => {
    const how = await send(linkTo(code), title);
    if (how === "copied") toast({ message: "Link copied." });
    else if (!how) toast({ message: "Couldn't share or copy the link. Press and hold it to copy.", ok: false });
  };

  if (made) {
    return (
      <section className="finder__made" aria-labelledby="made">
        <h2 id="made">Your link is ready</h2>
        <p className="finder__link">
          <a href={linkTo(made.code)} target="_blank" rel="noreferrer">
            {linkTo(made.code)}
          </a>
        </p>
        <div className="finder__actions">
          <button type="button" className="finder__primary" onClick={() => share(made.code, made.title)}>
            Share link
          </button>
          <button type="button" onClick={async () => toast((await navigator.clipboard.writeText(linkTo(made.code)).then(() => true, () => false)) ? { message: "Link copied." } : { message: "Couldn't copy. Press and hold the link.", ok: false })}>
            Copy
          </button>
        </div>
        <button type="button" className="finder__again" onClick={startAgain}>
          Find more projects
        </button>
        <Sent sent={sent} share={share} />
      </section>
    );
  }

  const results = found?.jobs ?? [];
  return (
    <>
      <form
        className="finder__search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          now();
        }}
      >
        <label htmlFor={ids.q}>Find past projects</label>
        <input id={ids.q} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. suspended sculpture" enterKeyHint="search" autoComplete="off" />
      </form>

      <div aria-live="polite" className="finder__status">
        {state === "busy" && "Searching…"}
        {state === "failed" && "The search didn't work. Check you're online and signed in, then try again."}
        {state === "idle" && found && (found.total === 0 ? "No projects match. Try fewer or different words." : `${found.total} ${found.total === 1 ? "project" : "projects"}${found.total > RESULTS ? `, best ${RESULTS} shown` : ""}`)}
      </div>

      <ul className="finder__results">
        {results.map((job) => {
          const on = picked.some((j) => j.id === job.id);
          const full = !on && picked.length >= MAX_PICKS;
          return (
            <li key={job.id}>
              <button type="button" className="finder__job" aria-pressed={on} disabled={!job.show_on_website || full} onClick={() => toggle(job)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {job.image ? <img src={job.image} alt="" loading="lazy" /> : <span className="finder__noimage" />}
                <span>
                  <strong>{job.title}</strong>
                  <small>
                    {[job.year, !job.show_on_website && "Not on the website"].filter(Boolean).join(" · ")}
                  </small>
                  {job.extract && <span className="finder__extract">{job.extract}</span>}
                </span>
                <span className="finder__tick" aria-hidden>
                  {on ? "✓" : "+"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {picked.length > 0 && (
        <section className="finder__tray" aria-labelledby="picked">
          <h2 id="picked">
            Picked {picked.length} of {MAX_PICKS}
          </h2>
          <ol>
            {picked.map((job) => (
              <li key={job.id}>
                {job.title}
                <button type="button" onClick={() => toggle(job)} aria-label={`Remove ${job.title}`}>
                  ×
                </button>
              </li>
            ))}
          </ol>
          {picked.length === MAX_PICKS && <p className="finder__hint">That&rsquo;s the most for one link.</p>}
          <label htmlFor={ids.label}>Who it&rsquo;s for (only staff see this)</label>
          <input id={ids.label} value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Sarah, Carriageworks" />
          <label htmlFor={ids.note}>Note on the page (optional)</label>
          <textarea id={ids.note} value={note} maxLength={1000} rows={3} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Here are a few projects like yours." />
          {problem && (
            <p role="alert" className="finder__problem">
              {problem}
            </p>
          )}
          <button type="button" className="finder__primary" onClick={make} disabled={busy}>
            {busy ? "Making link…" : "Make link"}
          </button>
        </section>
      )}

      {!q && <Sent sent={sent} share={share} />}
    </>
  );
}

/** Links already sent, with how often they were opened. */
function Sent({ sent, share }: { sent: SentShare[]; share: (code: string, title: string) => Promise<void> }) {
  const router = useRouter();
  const { toast, ask } = useSafetyNets();
  if (!sent.length) return null;
  const withdraw = async (s: SentShare) => {
    const yes = await ask({
      title: "Withdraw this link?",
      text: "Anyone who opens it will see “page not found”. You can restore it from the bin for 30 days.",
      yes: "Withdraw link",
      danger: true,
    });
    if (!yes) return;
    const result = await moveToBin("shares", String(s.id));
    toast({ message: result.ok ? "Link withdrawn." : result.message, ok: result.ok, undo: result.undo });
    router.refresh();
  };
  return (
    <section className="finder__sent" aria-labelledby="sent">
      <h2 id="sent">Links sent</h2>
      <ul>
        {sent.map((s) => (
          <li key={s.id}>
            <strong>{s.label || s.jobs.join(", ")}</strong>
            {s.label && <span className="finder__jobs">{s.jobs.join(", ")}</span>}
            <span className="finder__opens">
              {s.opens === 0 ? "Not opened yet" : `Opened ${s.opens === 1 ? "once" : `${s.opens} times`} · last ${when(s.last_opened_at!)}`}
            </span>
            <small>
              Made {when(s.created_at)}
              {s.created_by ? ` by ${s.created_by}` : ""}
            </small>
            <div className="finder__actions">
              <button type="button" onClick={() => share(s.code, s.label || "Projects from Event Engineering")}>
                Share again
              </button>
              <button type="button" onClick={() => withdraw(s)}>
                Withdraw
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

