"use client";

import { useId, useLayoutEffect, useRef, type ReactNode } from "react";

/** Every pop-up in /admin. Our own, because some built-in browsers (VS Code's, for one) block confirm(). */
export function Dialog({ title, onCancel, children }: { title: string; onCancel: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-focus]")?.focus();
    // Closing it, not just removing it, puts the cursor back where it was
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="admin__ask"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      <div>
        <h2 id={id}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

/** The main button and Cancel, always in that order. Without `onYes`, the main button sends the form it's in. */
export function DialogButtons({ yes, danger, onYes, onCancel }: { yes: string; danger?: boolean; onYes?: () => void; onCancel: () => void }) {
  return (
    <div className="admin__save">
      <button type={onYes ? "button" : "submit"} className={danger ? "admin__danger" : undefined} onClick={onYes}>
        {yes}
      </button>
      {/* Questions start on Cancel, so a stray Enter can't say yes */}
      <button type="button" className="admin__quiet" data-focus={onYes ? "" : undefined} onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}
