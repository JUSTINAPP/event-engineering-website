"use client";

import { useEffect, useRef, useState } from "react";
import type { Search } from "@/lib/admin/search-types";
import { JobSearch } from "./JobSearch";

const EMPTY: Search = { q: "", filters: [], sort: "best" };

/** Search from anywhere in /admin: the menu's Search button, or Cmd+K (Ctrl+K on Windows). */
export function QuickSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState(EMPTY);

  useEffect(() => {
    if (!open) return ref.current?.close();
    ref.current?.showModal();
    ref.current?.querySelector("input")?.focus();
  }, [open]);

  const close = () => {
    onClose();
    setSearch(EMPTY);
  };

  return (
    <dialog
      ref={ref}
      className="admin__quick"
      aria-label="Search jobs and enquiries"
      onClose={close}
      // Otherwise the first Esc only clears the search box
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        close();
      }}
      // Clicking outside the box
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      {open && (
        <div>
          <button type="button" className="admin__link admin__phone" onClick={close}>
            Close
          </button>
          <JobSearch search={search} onSearch={setSearch} max={8} enquiries autoFocus onOpen={close} />
        </div>
      )}
    </dialog>
  );
}
