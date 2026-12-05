"use client";

import { useEffect, useRef, useState } from "react";
import type { Search } from "@/lib/admin/search-types";
import { JobSearch } from "./JobSearch";

const EMPTY: Search = { q: "", filters: [], sort: "best" };

/** Search from anywhere in /admin: the menu's Search button, or Cmd+K (Ctrl+K on Windows). */
export function QuickSearch() {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(EMPTY);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      e.preventDefault();
      setOpen((o) => !o);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) ref.current?.showModal();
    else ref.current?.close();
  }, [open]);

  const close = () => {
    setOpen(false);
    setSearch(EMPTY);
  };

  return (
    <>
      <button type="button" className="admin__link" onClick={() => setOpen(true)}>
        Search <kbd>⌘K</kbd>
      </button>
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
        {open && <JobSearch search={search} onSearch={setSearch} max={8} enquiries autoFocus onOpen={close} />}
      </dialog>
    </>
  );
}
