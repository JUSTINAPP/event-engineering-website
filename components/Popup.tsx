"use client";

import { useEffect, useState, type ReactNode } from "react";

const KEY = "ee-popup-dismissed";

/**
 * Divi Areas exit-intent popup: opens once per session when the pointer leaves
 * the top of the window (desktop only), as on the live site.
 */
export function Popup({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem(KEY)) return;
    const onLeave = (e: MouseEvent) => {
      if (e.clientY <= 0 && !e.relatedTarget) {
        setOpen(true);
        sessionStorage.setItem(KEY, "1");
        document.removeEventListener("mouseout", onLeave);
      }
    };
    document.addEventListener("mouseout", onLeave);
    return () => document.removeEventListener("mouseout", onLeave);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  return (
    <div className="popup" role="dialog" aria-modal="true" aria-label="Newsletter sign-up" onClick={() => setOpen(false)}>
      <div className="popup__box" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="popup__close" aria-label="Close" onClick={() => setOpen(false)}>
          ×
        </button>
        {children}
      </div>
    </div>
  );
}
