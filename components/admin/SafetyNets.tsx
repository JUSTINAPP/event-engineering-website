"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { problem } from "@/lib/admin/signed-out";
import { undoChange } from "@/lib/admin/undo";
import { Dialog, DialogButtons } from "./Dialog";

type Toast = { message: string; undo?: number | number[]; /** false if it went wrong */ ok?: boolean };
type Question = { title: string; text?: string; details?: string[]; yes: string; /** It deletes or loses something */ danger?: boolean };

/** The browser's Navigation API, which TypeScript doesn't know yet. Without it, Back just doesn't ask. */
type Navigation = EventTarget & { currentEntry: { url: string } | null; traverseTo: (key: string) => { committed: Promise<unknown> } };
type NavigateEvent = Event & { navigationType: string; destination: { key: string; url: string } };
type Nets = {
  /** Say what happened, with an Undo button if `undo` is set. */
  toast: (t: Toast) => void;
  ask: (q: Question) => Promise<boolean>;
  unsaved: RefObject<Set<string>>;
};

const Context = createContext<Nets | null>(null);
export const useSafetyNets = () => useContext(Context)!;

const TOAST_MS = 15_000;
/** So the last few changes can each be undone */
const MAX_TOASTS = 3;
const LEAVE: Question = { title: "Leave without saving?", text: "You have changes on this page that aren’t saved.", yes: "Leave without saving", danger: true };

/** Undo messages, "are you sure?" questions and the unsaved changes warning, for every /admin page. */
export function SafetyNets({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<(Toast & { key: string })[]>([]);
  const [question, setQuestion] = useState<(Question & { answer: (yes: boolean) => void }) | null>(null);
  const unsaved = useRef(new Set<string>());
  const leaving = useRef(false);

  const show = useCallback((t: Toast) => setToasts((all) => [...all, { ...t, key: crypto.randomUUID() }].slice(-MAX_TOASTS)), []);
  const close = useCallback((key: string) => setToasts((all) => all.filter((t) => t.key !== key)), []);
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
      if (!el || (el instanceof HTMLAnchorElement && (el.target === "_blank" || el.hasAttribute("download") || el.getAttribute("href")!.startsWith("#")))) return;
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

  // The Back and Forward buttons
  useEffect(() => {
    const { navigation } = window as { navigation?: Navigation };
    const onNavigate = async (event: Event) => {
      const e = event as NavigateEvent;
      if (e.navigationType !== "traverse" || !e.cancelable || !unsaved.current.size || leaving.current) return;
      const path = (url?: string) => url && new URL(url).pathname;
      if (path(e.destination.url) === path(navigation!.currentEntry?.url)) return;
      e.preventDefault();
      if (!(await ask(LEAVE))) return;
      leaving.current = true;
      await navigation!.traverseTo(e.destination.key).committed.catch(console.error);
      leaving.current = false;
    };
    navigation?.addEventListener("navigate", onNavigate);
    return () => navigation?.removeEventListener("navigate", onNavigate);
  }, [ask]);

  async function undo({ key, undo: id }: (typeof toasts)[number]) {
    const lose = unsaved.current.size > 0;
    if (lose && !(await ask({ title: "Undo this?", text: "You have newer changes that aren’t saved. Undo will lose them too.", yes: "Undo", danger: true }))) return;
    const result = await undoChange(id!).catch((e) => ({ ok: false, message: problem(e, "Sorry, that didn't work. Please try again.") }));
    if (result.ok && lose) {
      leaving.current = true;
      window.location.reload();
      return;
    }
    close(key);
    show({ message: result.message, ok: result.ok });
  }

  return (
    <Context value={{ toast: show, ask, unsaved }}>
      {children}
      <div role="status" className="admin__toasts">
        {toasts.map((t) => (
          <ToastBox key={t.key} toast={t} onUndo={() => undo(t)} onClose={() => close(t.key)} />
        ))}
      </div>
      {question && <Ask {...question} />}
    </Context>
  );
}

function ToastBox({ toast, onUndo, onClose }: { toast: Toast; onUndo: () => Promise<void>; onClose: () => void }) {
  const [undoing, setUndoing] = useState(false);
  const done = useRef(onClose);
  useEffect(() => {
    if (undoing) return;
    const timer = setTimeout(() => done.current(), TOAST_MS);
    return () => clearTimeout(timer);
  }, [undoing]);
  return (
    <div className="admin__toast" data-failed={toast.ok === false || undefined}>
      <span>{toast.message}</span>
      {toast.undo !== undefined && (
        <button
          type="button"
          disabled={undoing}
          onClick={async () => {
            setUndoing(true);
            await onUndo();
            setUndoing(false);
          }}
        >
          {undoing ? "Undoing…" : "Undo"}
        </button>
      )}
      <button type="button" aria-label="Close" onClick={onClose}>
        ✕
      </button>
    </div>
  );
}

function Ask({ title, text, details, yes, danger, answer }: Question & { answer: (yes: boolean) => void }) {
  return (
    <Dialog title={title} onCancel={() => answer(false)}>
      {text && <p>{text}</p>}
      {details && (
        <ul>
          {details.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
      <DialogButtons yes={yes} danger={danger} onYes={() => answer(true)} onCancel={() => answer(false)} />
    </Dialog>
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
