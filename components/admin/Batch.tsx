"use client";

import { Children, useState, type ReactNode } from "react";

/** A long list, a few at a time. */
export function Batch({ size = 10, children }: { size?: number; children: ReactNode }) {
  const [shown, setShown] = useState(size);
  const all = Children.toArray(children);
  return (
    <>
      <ul className="admin__cards">{all.slice(0, shown)}</ul>
      {all.length > shown && (
        <p className="admin__next">
          Showing {shown} of {all.length}
          <button type="button" className="admin__quiet" onClick={() => setShown(shown + size)}>
            Show {Math.min(size, all.length - shown)} more
          </button>
        </p>
      )}
    </>
  );
}
