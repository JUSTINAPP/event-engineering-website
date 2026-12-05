"use client";

import Link from "next/link";
import { useEffect, useState, type KeyboardEvent, type ReactNode } from "react";
import { shortDate, STAGES, type Stage } from "@/lib/admin/enquiry";
import { missingDetails } from "@/lib/admin/job";
import { CHIPS, facetName, facetsOf, MENUS, SORTS, toParams, type Found, type Search, type Sort } from "@/lib/admin/search-types";
import { lastEdited } from "@/lib/admin/last-edited";

/** Results as you type. Keeps showing the last ones until new ones arrive, and remembers what's been searched. */
function useFound(search: Search, initial?: Found) {
  const query = toParams(search).toString();
  const [{ seen, last }, setFound] = useState<{ seen: Record<string, Found>; last?: Found }>({ seen: initial ? { [query]: initial } : {}, last: initial });
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/?${query}`, { signal: stop.signal });
        if (!res.ok) throw new Error(`Search: ${res.status}`);
        const found = (await res.json()) as Found;
        setFound(({ seen }) => ({ seen: { ...seen, [query]: found }, last: found }));
        setFailed(false);
      } catch (e) {
        if (!stop.signal.aborted) {
          console.error(e);
          setFailed(true);
        }
      }
    }, 60);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [query]);
  return { found: seen[query] ?? last, failed };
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
  const { found, failed } = useFound(search, initial);
  const people = useEnquiryHits(enquiries ? search.q : "");
  const [active, setActive] = useState(0);
  const { q, filters, sort } = search;
  const set = (patch: Partial<Search>) => {
    setActive(0);
    onSearch({ ...search, ...patch });
  };
  const toggle = (facet: string) => set({ filters: filters.includes(facet) ? filters.filter((f) => f !== facet) : [...filters, facet] });
  const counts = found?.counts ?? {};
  const jobs = found?.jobs.slice(0, max) ?? [];

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const links = e.currentTarget.closest("[data-search]")!.querySelectorAll<HTMLAnchorElement>("[data-result]");
    if (e.key === "Enter") {
      e.preventDefault();
      links[active]?.click();
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && links.length) {
      e.preventDefault();
      const next = (active + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length;
      setActive(next);
      links[next].scrollIntoView({ block: "nearest" });
    }
  };

  return (
    <div data-search role="search">
      <input
        type="search"
        aria-label={enquiries ? "Search jobs and enquiries" : "Search jobs"}
        placeholder={enquiries ? "Search jobs, clients, people, phone numbers…" : "Search jobs, clients, places, tags…"}
        autoFocus={autoFocus}
        autoComplete="off"
        maxLength={200}
        value={q}
        onChange={(e) => set({ q: e.target.value })}
        onKeyDown={onKeyDown}
      />
      {people.length > 0 && (
        <ul className="admin__jobs" aria-label="Enquiries">
          {people.map((e, n) => (
            <li key={e.id}>
              <Link href={`/admin/enquiries/${e.id}/`} data-result data-active={n === active || undefined} onClick={onOpen}>
                <span>
                  <strong>{e.name}</strong>
                  <span>{["Enquiry", STAGES[e.stage], e.company, shortDate(e.created_at)].filter(Boolean).join(" · ")}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="admin__filterchips">
        {Object.entries(CHIPS).flatMap(([key, names]) =>
          Object.keys(names).map((value) => {
            const facet = `${key}:${value}`;
            const on = filters.includes(facet);
            return (
              <button key={facet} type="button" className="admin__chip" aria-pressed={on} disabled={!on && !counts[facet]} onClick={() => toggle(facet)}>
                {facetName(facet)} {counts[facet] ? <small>{counts[facet]}</small> : null}
              </button>
            );
          }),
        )}
        {Object.entries(MENUS).map(([key, label]) => {
          const now = filters.find((f) => f.startsWith(`${key}:`)) ?? "";
          const choices = facetsOf(counts, key);
          if (key === "year") choices.reverse();
          return (
            <select
              key={key}
              className="admin__chip"
              aria-label={label}
              data-on={!!now || undefined}
              value={now}
              onChange={(e) => set({ filters: [...filters.filter((f) => f !== now), ...(e.target.value ? [e.target.value] : [])] })}
            >
              <option value="">{label}</option>
              {now && !counts[now] && <option value={now}>{facetName(now)}</option>}
              {choices.map((c) => (
                <option key={c.facet} value={c.facet}>
                  {c.value} ({c.count})
                </option>
              ))}
            </select>
          );
        })}
        <select className="admin__chip" aria-label="Sort" value={sort} onChange={(e) => set({ sort: e.target.value as Sort })}>
          {Object.entries(SORTS).map(([v, name]) => (
            <option key={v} value={v}>
              Sort: {name}
            </option>
          ))}
        </select>
      </div>
      <p role="status">
        {failed ? "Sorry, search isn’t working. Please try again." : found && `${found.total} ${found.total === 1 ? "job" : "jobs"}`}{" "}
        {filters.length > 0 && (
          <button type="button" className="admin__link" onClick={() => set({ filters: [] })}>
            Clear filters
          </button>
        )}
      </p>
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
                {(!j.show_on_website || missingDetails(j).length > 0) && (
                  <span>
                    {!j.show_on_website && <em>Draft</em>} {missingDetails(j).length > 0 && <em>Needs details</em>}
                  </span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {found && found.total > jobs.length && (
        <Link href={`/admin/?${toParams(search)}`} onClick={onOpen}>
          See all {found.total} jobs
        </Link>
      )}
    </div>
  );
}
