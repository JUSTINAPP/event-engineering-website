"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { undoChange } from "@/lib/admin/undo";

type Toast = { message: string; undo?: number };
type Question = { text: string; details?: string[]; yes: string };
type Nets = {
  /** Say what happened, with an Undo button if `undo` is set. */
  toast: (t: Toast) => void;
  ask: (q: Question) => Promise<boolean>;
  unsaved: RefObject<Set<string>>;
};

const Context = createContext<Nets | null>(null);
export const useSafetyNets = () => useContext(Context)!;

const TOAST_MS = 15_000;
const LEAVE: Question = { text: "You have changes that aren’t saved. Leave this page?", yes: "Leave without saving" };

/** Undo messages, "are you sure?" questions and the unsaved changes warning, for every /admin page. */
export function SafetyNets({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<(Toast & { key: number }) | null>(null);
  const [question, setQuestion] = useState<(Question & { answer: (yes: boolean) => void }) | null>(null);
  const [undoing, setUndoing] = useState(false);
  const unsaved = useRef(new Set<string>());
  const leaving = useRef(false);

  const show = useCallback((t: Toast) => setToast({ ...t, key: Date.now() }), []);
  const ask = useCallback(
    (q: Question) =>
      new Promise<boolean>((resolve) =>
        setQuestion({
          ...q,
          answer: (yes) => {
            setQuestion(null);
            resolve(yes);
          },
        }),
      ),
    [],
  );

  useEffect(() => {
    if (!toast || undoing) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast, undoing]);

  // Closing the tab, reloading or going to another site
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (unsaved.current.size && !leaving.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  // Links within /admin, and anything marked data-leaves. Caught before Next.js sees the click.
  useEffect(() => {
    const onClick = async (e: MouseEvent) => {
      if (!unsaved.current.size || leaving.current || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const el = (e.target as Element).closest<HTMLElement>("a[href], [data-leaves]");
      if (!el || (el instanceof HTMLAnchorElement && (el.target === "_blank" || el.hasAttribute("download")))) return;
      e.preventDefault();
      e.stopPropagation();
      if (!(await ask(LEAVE))) return;
      leaving.current = true;
      el.click();
      leaving.current = false;
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [ask]);

  async function undo(id: number) {
    const lose = unsaved.current.size > 0;
    if (lose && !(await ask({ text: "You have newer changes that aren’t saved. Undo will lose them too.", yes: "Undo" }))) return;
    setUndoing(true);
    const result = await undoChange(id).catch(() => ({ ok: false, message: "Sorry, that didn't work. Please try again." }));
    setUndoing(false);
    if (result.ok && lose) {
      leaving.current = true;
      window.location.reload();
    } else show({ message: result.message });
  }

  return (
    <Context value={{ toast: show, ask, unsaved }}>
      {children}
      <div role="status" className="admin__toasts">
        {toast && (
          <div key={toast.key} className="admin__toast">
            <span>{toast.message}</span>
            {toast.undo !== undefined && (
              <button type="button" disabled={undoing} onClick={() => undo(toast.undo!)}>
                {undoing ? "Undoing…" : "Undo"}
              </button>
            )}
            <button type="button" aria-label="Close" onClick={() => setToast(null)}>
              ✕
            </button>
          </div>
        )}
      </div>
      {question && <Ask {...question} />}
    </Context>
  );
}

/** Our own dialog: some built-in browsers (VS Code's, for one) block confirm(). */
function Ask({ text, details, yes, answer }: Question & { answer: (yes: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog
      ref={ref}
      className="admin__ask"
      onCancel={(e) => {
        e.preventDefault();
        answer(false);
      }}
    >
      <p>{text}</p>
      {details && (
        <ul>
          {details.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
      <div className="admin__save">
        <button type="button" onClick={() => answer(true)}>
          {yes}
        </button>
        <button type="button" className="admin__link" autoFocus onClick={() => answer(false)}>
          Cancel
        </button>
      </div>
    </dialog>
  );
}

/** Whether a form has unsaved changes. While it does, leaving the page asks first. */
export function useUnsaved() {
  const { unsaved } = useSafetyNets();
  const id = useId();
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!dirty) return;
    const all = unsaved.current;
    all.add(id);
    return () => void all.delete(id);
  }, [dirty, id, unsaved]);
  return [dirty, setDirty] as const;
}
