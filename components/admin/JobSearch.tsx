"use client";

import Link from "next/link";
import { useEffect, useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { shortDate, STAGES, type Stage } from "@/lib/admin/enquiry";
import { missingDetails } from "@/lib/admin/job";
import { CHIP_LABELS, CHIPS, facetName, facetsOf, MENUS, SORTS, toParams, type Found, type Search, type Sort } from "@/lib/admin/search-types";
import { problem, SIGNED_OUT } from "@/lib/admin/signed-out";
import { lastEdited } from "@/lib/admin/last-edited";
import { Empty } from "./Page";

/** Results as you type. Keeps showing the last ones until new ones arrive, and remembers what's been searched. */
function useFound(search: Search, initial?: Found) {
  const query = toParams(search).toString();
  const [{ seen, last }, setFound] = useState<{ seen: Record<string, Found>; last?: Found }>({ seen: initial ? { [query]: initial } : {}, last: initial });
  /** What went wrong */
  const [failed, setFailed] = useState("");
  const [tries, setTries] = useState(0);
  useEffect(() => {
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/?${query}`, { signal: stop.signal });
        if (!res.ok) throw new Error(res.status === 401 ? SIGNED_OUT : `Search: ${res.status}`);
        const found = (await res.json()) as Found;
        setFound(({ seen }) => ({ seen: { ...seen, [query]: found }, last: found }));
        setFailed("");
      } catch (e) {
        if (!stop.signal.aborted) {
          console.error(e);
          setFailed(problem(e, "Search isn’t working right now. Check your internet connection, then try again."));
        }
      }
    }, 60);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [query, tries]);
  return { found: seen[query] ?? last, /** For what's typed now, not the last search */ current: !!seen[query], failed: seen[query] ? "" : failed, retry: () => setTries((n) => n + 1) };
}

type FoundEnquiry = { id: string; name: string; company: string | null; stage: Stage; created_at: string };

/** Enquiries that match what's typed. */
function useEnquiryHits(q: string) {
  const [hits, setHits] = useState<{ q: string; found: FoundEnquiry[] }>({ q: "", found: [] });
  useEffect(() => {
    if (!q.trim()) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/enquiries/?${new URLSearchParams({ q })}`, { signal: stop.signal });
        if (res.ok) setHits({ q, found: await res.json() });
      } catch (e) {
        if (!stop.signal.aborted) console.error(e);
      }
    }, 60);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [q]);
  return q.trim() ? hits.found : [];
}

/** Marks the words that matched, including synonyms and other forms of them. */
function Highlight({ text, words }: { text: string; words: string[] }): ReactNode {
  if (!words.length) return text;
  // The database only sends letters, numbers, spaces and hyphens
  const parts = text.split(new RegExp(`((?<![\\p{L}\\p{N}])(?:${words.join("|")})[\\p{L}\\p{N}]*)`, "giu"));
  return parts.map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p));
}

type Props = { search: Search; onSearch: (s: Search) => void; initial?: Found; max?: number; /** Find enquiries too */ enquiries?: boolean; autoFocus?: boolean; onOpen?: () => void };

/** Job search with filters: the Jobs page, and Cmd+K anywhere in /admin. */
export function JobSearch({ search, onSearch, initial, max = Infinity, enquiries, autoFocus, onOpen }: Props) {
  const { found, current, failed, retry } = useFound(search, initial);
  const [choosing, setChoosing] = useState(false);
  const panel = useId();
  const people = useEnquiryHits(enquiries ? search.q : "");
  const [active, setActive] = useState(0);
  const { q, filters, sort } = search;
  const set = (patch: Partial<Search>) => {
    setActive(0);
    onSearch({ ...search, ...patch });
  };
  const toggle = (facet: string) => set({ filters: filters.includes(facet) ? filters.filter((f) => f !== facet) : [...filters, facet] });
  const counts = found?.counts ?? {};
  const jobs = failed ? [] : (found?.jobs.slice(0, max) ?? []);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const links = e.currentTarget.closest("[data-search]")!.querySelectorAll<HTMLAnchorElement>("[data-result]");
    if (e.key === "Enter") {
      e.preventDefault();
      // On a phone, Enter just puts the keyboard away
      if (window.matchMedia("(pointer: coarse)").matches) e.currentTarget.blur();
      else if (q.trim() && current) links[active]?.click();
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && links.length) {
      e.preventDefault();
      const next = (active + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length;
      setActive(next);
      links[next].scrollIntoView({ block: "nearest" });
    }
  };

  return (
    <div data-search role="search" className="admin__search">
      <div className="admin__searchbox">
        <input
          type="search"
          aria-label={enquiries ? "Search jobs and enquiries" : "Search jobs"}
          placeholder={enquiries ? "Jobs, clients, people, phone numbers…" : "Jobs, clients, places, tags…"}
          autoFocus={autoFocus}
          autoComplete="off"
          enterKeyHint="search"
          maxLength={200}
          value={q}
          onChange={(e) => set({ q: e.target.value })}
          onKeyDown={onKeyDown}
        />
        <button type="button" className="admin__quiet" aria-expanded={choosing} aria-controls={panel} onClick={() => setChoosing(!choosing)}>
          Filters{filters.length > 0 && ` (${filters.length})`}
        </button>
      </div>
      <div id={panel} className="admin__panel" hidden={!choosing}>
        {Object.entries(CHIPS).map(([key, names]) => {
          const choices = Object.keys(names)
            .map((value) => `${key}:${value}`)
            .filter((facet) => counts[facet] || filters.includes(facet));
          return (
            choices.length > 0 && (
              <fieldset key={key}>
                <legend>{CHIP_LABELS[key]}</legend>
                <div className="admin__chips">
                  {choices.map((facet) => (
                    <button key={facet} type="button" className="admin__chip" aria-pressed={filters.includes(facet)} onClick={() => toggle(facet)}>
                      {facetName(facet)} <small>{counts[facet] ?? 0}</small>
                    </button>
                  ))}
                </div>
              </fieldset>
            )
          );
        })}
        <div className="admin__gaps">
          {Object.entries(MENUS).map(([key, label]) => {
            const now = filters.find((f) => f.startsWith(`${key}:`)) ?? "";
            const choices = facetsOf(counts, key);
            if (key === "year") choices.reverse();
            return (
              <label key={key}>
                {label}
                <select value={now} onChange={(e) => set({ filters: [...filters.filter((f) => f !== now), ...(e.target.value ? [e.target.value] : [])] })}>
                  <option value="">Any</option>
                  {now && !counts[now] && <option value={now}>{facetName(now)}</option>}
                  {choices.map((c) => (
                    <option key={c.facet} value={c.facet}>
                      {c.value} ({c.count})
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
          <label>
            Sort by
            <select value={sort} onChange={(e) => set({ sort: e.target.value as Sort })}>
              {Object.entries(SORTS).map(([v, name]) => (
                <option key={v} value={v}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      {filters.length > 0 && (
        <div className="admin__chips">
          {filters.map((f) => (
            <button key={f} type="button" className="admin__chip" aria-label={`Remove the filter ${facetName(f)}`} onClick={() => toggle(f)}>
              {facetName(f)} ✕
            </button>
          ))}
          <button type="button" className="admin__link" onClick={() => set({ filters: [] })}>
            Clear filters
          </button>
        </div>
      )}
      {people.length > 0 && (
        <>
          <h2 className="admin__count-of">Enquiries</h2>
          <ul className="admin__jobs" aria-label="Enquiries">
            {people.map((e, n) => (
              <li key={e.id}>
                <Link href={`/admin/enquiries/${e.id}/`} data-result data-active={n === active || undefined} onClick={onOpen}>
                  <span>
                    <strong>{e.name}</strong>
                    <span>{[STAGES[e.stage], e.company, shortDate(e.created_at)].filter(Boolean).join(" · ")}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <p role="status" className="admin__count-of">
        {!failed && found && `${found.total} ${found.total === 1 ? "job" : "jobs"}`}
      </p>
      {failed && (
        <div role="alert" className="admin__failed">
          <p>{failed}</p>
          <button type="button" className="admin__quiet" onClick={retry}>
            Try again
          </button>
        </div>
      )}
      {!failed && found?.total === 0 && !people.length && (
        <Empty title={q.trim() ? `No jobs match “${q.trim()}”` : "No jobs match those filters"}>
          <p>Try fewer words, or a client, a place or a year.</p>
          <button type="button" className="admin__quiet" onClick={() => set({ q: "", filters: [] })}>
            Clear the search
          </button>
        </Empty>
      )}
      {jobs.length > 0 && (
        <ul className="admin__jobs">
          {jobs.map((j, n) => (
            <li key={j.id}>
              <Link href={`/admin/jobs/${j.id}/`} data-result data-active={(q && n + people.length === active) || undefined} onClick={onOpen}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {j.image ? <img src={j.image} alt="" loading="lazy" /> : <span className="admin__noimage" />}
                <span>
                  <strong>
                    <Highlight text={j.title} words={found!.words} />
                  </strong>
                  <span>
                    <Highlight text={[j.client, j.location, j.year].filter(Boolean).join(" · ")} words={found!.words} />
                  </span>
                  {j.extract && (
                    <span className="admin__extract">
                      <Highlight text={j.extract} words={found!.words} />
                    </span>
                  )}
                  {!q && (
                    // "2 min ago" can change between the server and the browser
                    <span className="admin__help" suppressHydrationWarning>
                      {lastEdited(j.edited)}
                    </span>
                  )}
                </span>
                {(!j.show_on_website || missingDetails(j).length > 0) && (
                  <span className="admin__tags">
                    {!j.show_on_website && <em>Draft</em>}
                    {missingDetails(j).length > 0 && <em>Needs details</em>}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!failed && found && found.total > jobs.length && (
        <Link href={`/admin/?${toParams(search)}`} onClick={onOpen}>
          See all {found.total} jobs
        </Link>
      )}
    </div>
  );
}
