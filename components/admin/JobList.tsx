"use client";

import { useSearchParams } from "next/navigation";
import { fromParams, toParams, type Found } from "@/lib/admin/search-types";
import { JobSearch } from "./JobSearch";

/** Every job, with the search kept in the URL so Back returns to the same list. */
export function JobList({ initial }: { initial: Found }) {
  const search = fromParams(useSearchParams());
  return (
    <JobSearch
      search={search}
      initial={initial}
      onSearch={(s) => {
        const query = toParams(s).toString();
        window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
      }}
    />
  );
}
