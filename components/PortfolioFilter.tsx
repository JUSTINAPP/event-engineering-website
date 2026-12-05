"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useId, useState, type ReactNode } from "react";

export type Option = { value: string; label: string };
export type FilterKey = "type" | "client" | "location";
export type PortfolioItem = { id: number; tile: ReactNode } & Record<FilterKey, Option[]>;

const FILTERS: { key: FilterKey; label: string; all: string }[] = [
  { key: "type", label: "Type", all: "All types" },
  { key: "client", label: "Client", all: "All clients" },
  { key: "location", label: "Location", all: "All locations" },
];

type Selected = Partial<Record<FilterKey, string>>;

const matches = (item: PortfolioItem, selected: Selected, except?: FilterKey) =>
  FILTERS.every(({ key }) => key === except || !selected[key] || item[key].some((o) => o.value === selected[key]));

/** Distinct options, A to Z. */
function optionsIn(items: PortfolioItem[], key: FilterKey): Option[] {
  const byValue = new Map(items.flatMap((i) => i[key]).map((o) => [o.value, o]));
  return [...byValue.values()].sort((a, b) => a.label.localeCompare(b.label, "en-AU"));
}

/**
 * Portfolio grid with type, client and location filters, kept in the URL
 * (?type=events&location=sydney) so a filtered view can be shared.
 * The full grid is prerendered; the URL is only known in the browser.
 */
export function PortfolioFilter({ items }: { items: PortfolioItem[] }) {
  const id = useId();
  const [query, setQuery] = useState("");

  // Values that no project has (an old link, say) are ignored.
  const params = new URLSearchParams(query);
  const selected: Selected = {};
  for (const { key } of FILTERS) {
    const value = params.get(key);
    if (value && items.some((i) => i[key].some((o) => o.value === value))) selected[key] = value;
  }
  const active = Object.keys(selected).length > 0;
  const shown = items.filter((i) => matches(i, selected));
  const filters = FILTERS.filter(({ key }) => items.some((i) => i[key].length));

  const change = (next: Selected) => {
    const url = new URL(window.location.href);
    for (const { key } of FILTERS) {
      if (next[key]) url.searchParams.set(key, next[key]);
      else url.searchParams.delete(key);
    }
    // Next.js passes this on to useSearchParams.
    window.history.replaceState(null, "", url);
  };

  return (
    <>
      <Suspense>
        <ReadQuery onChange={setQuery} />
      </Suspense>
      {filters.length > 0 && (
        <form className="portfolio-filter" role="search" aria-label="Filter projects" onSubmit={(e) => e.preventDefault()}>
          {filters.map(({ key, label, all }) => (
            <p key={key} className="portfolio-filter__field">
              <label htmlFor={`${id}-${key}`}>{label}</label>
              <select id={`${id}-${key}`} value={selected[key] ?? ""} onChange={(e) => change({ ...selected, [key]: e.target.value })}>
                <option value="">{all}</option>
                {/* Only what the other filters leave, so a choice never comes up empty */}
                {optionsIn(items.filter((i) => matches(i, selected, key)), key).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </p>
          ))}
          <p className="portfolio-filter__status">
            <span role="status">
              {shown.length} {shown.length === 1 ? "project" : "projects"}
            </span>
            {active && (
              <button type="button" onClick={() => change({})}>
                Clear filters
              </button>
            )}
          </p>
        </form>
      )}
      <ul className="tile-grid">
        {shown.map((i) => (
          <li key={i.id}>{i.tile}</li>
        ))}
      </ul>
    </>
  );
}

/** Reports the URL's query. On its own in a Suspense boundary so the grid itself can be prerendered. */
function ReadQuery({ onChange }: { onChange: (query: string) => void }) {
  const query = useSearchParams().toString();
  useEffect(() => onChange(query), [query, onChange]);
  return null;
}
