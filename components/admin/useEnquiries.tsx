"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition, type RefObject } from "react";
import { updateEnquiry } from "@/lib/admin/enquiry-actions";
import { enquiryName, LOST_REASONS, shortDate, STAGE_KEYS, STAGES, sydneyDate, workday, type Enquiry, type EnquiryPatch, type Person, type Stage } from "@/lib/admin/enquiry";
import { ENQUIRY_KEYS } from "@/lib/admin/shortcuts";
import { problem } from "@/lib/admin/signed-out";
import type { Result } from "@/lib/admin/undo";
import { Dialog, DialogButtons } from "./Dialog";
import { useSafetyNets } from "./SafetyNets";

export const failed = (e: unknown): Result => ({ ok: false, message: problem(e) });

type Asking = { about: "lost" | "quoted" | "won" | "next"; enquiry: Enquiry };

/** Change enquiries on any of the screens. Changes show straight away, then save with an Undo message. */
export function useEnquiries(saved: Enquiry[]) {
  const { toast } = useSafetyNets();
  const [pending, start] = useTransition();
  const [enquiries, change] = useOptimistic(saved, (all, { id, patch }: { id: string; patch: EnquiryPatch }) => all.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  const [asking, setAsking] = useState<Asking | null>(null);

  /** `seen` is the enquiry as it looked when they decided. If it's been changed since, this isn't saved. */
  const save = (id: string, patch: EnquiryPatch, seen: Enquiry = enquiries.find((e) => e.id === id)!) =>
    start(async () => {
      const was = Object.fromEntries(Object.keys(patch).map((key) => [key, seen[key as keyof EnquiryPatch]])) as EnquiryPatch;
      change({ id, patch });
      toast(await updateEnquiry(id, patch, was).catch(failed));
    });
  /** Change its status, after asking for anything that goes with it. */
  const move = (enquiry: Enquiry, stage: Stage) => {
    if (stage === enquiry.stage) return;
    if (stage === "lost" || stage === "quoted" || (stage === "won" && enquiry.quote_value === null)) setAsking({ about: stage, enquiry });
    else save(enquiry.id, { stage, lost_reason: null });
  };
  /** A follow-up is done: what's next? */
  const followedUp = (enquiry: Enquiry) => setAsking({ about: "next", enquiry });

  const answer = (patch: EnquiryPatch | null) => {
    setAsking(null);
    if (patch) save(asking!.enquiry.id, patch, asking!.enquiry);
  };
  const name = asking && enquiryName(asking.enquiry);
  const titles = { lost: `Why was ${name} lost?`, next: `When should someone follow up with ${name} again?`, quoted: `What did you quote ${name}?`, won: `What was ${name}’s job worth?` };
  const dialog = asking && (
    <Dialog title={titles[asking.about]} onCancel={() => answer(null)}>
      {asking.about === "lost" && <LostReason onAnswer={answer} />}
      {asking.about === "next" && <NextFollowUp onAnswer={answer} />}
      {(asking.about === "quoted" || asking.about === "won") && <Quote enquiry={asking.enquiry} stage={asking.about} onAnswer={answer} />}
    </Dialog>
  );
  return { enquiries, pending, save, move, followedUp, dialog };
}

// ---------------------------------------------------------------- questions

type Question = { enquiry: Enquiry; /** null: cancelled */ onAnswer: (patch: EnquiryPatch | null) => void };

/** Reads a dollar amount as typed: "$12,500" */
export const readMoney = (v: string) => (v.trim() ? Number(v.replace(/[$,\s]/g, "")) : null);

function LostReason({ onAnswer }: Pick<Question, "onAnswer">) {
  const lose = (lost_reason: string) => onAnswer({ stage: "lost", lost_reason });
  return (
    <form
      className="admin__form"
      onSubmit={(e) => {
        e.preventDefault();
        const reason = String(new FormData(e.currentTarget).get("reason")).trim();
        if (reason) lose(reason);
      }}
    >
      <div className="admin__chips">
        {LOST_REASONS.map((r) => (
          <button key={r} type="button" className="admin__chip" onClick={() => lose(r)}>
            {r}
          </button>
        ))}
      </div>
      <label>
        Something else
        <input name="reason" required maxLength={200} />
      </label>
      <DialogButtons yes="Save" onCancel={() => onAnswer(null)} />
    </form>
  );
}

function Quote({ enquiry, stage, onAnswer }: Question & { stage: "quoted" | "won" }) {
  const today = sydneyDate();
  const [error, setError] = useState("");
  return (
    <form
      className="admin__form"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const quote_value = readMoney(String(data.get("value")));
        if (quote_value !== null && !(quote_value >= 0)) return setError("Please enter an amount, like 12500.");
        const follow = data.get("follow");
        onAnswer({ stage, lost_reason: null, quote_value, ...(follow === null ? {} : { follow_up_on: String(follow) || null }) });
      }}
    >
      <label>
        Amount, without GST
        <input name="value" inputMode="decimal" placeholder="Leave blank if you’re not sure yet" defaultValue={enquiry.quote_value ?? ""} autoFocus />
      </label>
      {error && <span className="admin__error">{error}</span>}
      {stage === "quoted" && (
        <label>
          Follow up on
          <input name="follow" type="date" defaultValue={enquiry.follow_up_on && enquiry.follow_up_on > today ? enquiry.follow_up_on : workday(today, 3)} />
        </label>
      )}
      <DialogButtons yes={`Move to ${STAGES[stage]}`} onCancel={() => onAnswer(null)} />
    </form>
  );
}

function NextFollowUp({ onAnswer }: Pick<Question, "onAnswer">) {
  const today = sydneyDate();
  const choices = { Tomorrow: 1, "In 3 days": 3, "Next week": 7, "In 2 weeks": 14 };
  return (
    <form
      className="admin__form"
      onSubmit={(e) => {
        e.preventDefault();
        onAnswer({ follow_up_on: String(new FormData(e.currentTarget).get("date")) });
      }}
    >
      <div className="admin__chips">
        {Object.entries(choices).map(([text, n]) => (
          <button key={text} type="button" className="admin__chip" onClick={() => onAnswer({ follow_up_on: workday(today, n) })}>
            {text} <small>{shortDate(workday(today, n))}</small>
          </button>
        ))}
        <button type="button" className="admin__chip" onClick={() => onAnswer({ follow_up_on: null })}>
          No more follow-ups
        </button>
      </div>
      <label>
        Another date
        <input name="date" type="date" min={today} required />
      </label>
      <DialogButtons yes="Save" onCancel={() => onAnswer(null)} />
    </form>
  );
}

// ---------------------------------------------------------------- menus

export function StageMenu({ enquiry, onMove }: { enquiry: Enquiry; onMove: (e: Enquiry, stage: Stage) => void }) {
  return (
    <select data-key="stage" aria-label={`Status of ${enquiryName(enquiry)}`} value={enquiry.stage} onChange={(e) => onMove(enquiry, e.target.value as Stage)}>
      {STAGE_KEYS.map((s) => (
        <option key={s} value={s}>
          {STAGES[s]}
        </option>
      ))}
    </select>
  );
}

export function PersonMenu({ enquiry, people, onSave }: { enquiry: Enquiry; people: Person[]; onSave: (id: string, patch: EnquiryPatch) => void }) {
  return (
    <select
      data-key="assign"
      aria-label={`Who's handling ${enquiryName(enquiry)}`}
      value={enquiry.assigned_to ?? ""}
      onChange={(e) => onSave(enquiry.id, { assigned_to: e.target.value || null })}
    >
      <option value="">Nobody yet</option>
      {people.map((p) => (
        <option key={p.user_id} value={p.user_id}>
          {p.name}
        </option>
      ))}
    </select>
  );
}

// ---------------------------------------------------------------- shortcuts

/** Put the cursor in a field, and open it if it's a menu or a date. */
function open(el: HTMLElement) {
  el.focus();
  if (el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && el.type === "date")) {
    try {
      el.showPicker();
    } catch {
      // Some browsers only open it on a click. It still has the cursor.
    }
  }
}

/**
 * Keyboard shortcuts for the enquiry under the mouse or with the cursor in it (marked
 * data-enquiry), or for the only one on its own page. They only ever open something, so
 * a stray key can't change anything. Fields a card doesn't have open on its page.
 */
export function useShortcuts(root: RefObject<HTMLElement | null>, only?: boolean) {
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const at = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || at.closest("dialog")) return;
      if (at.closest("input:not([type=checkbox]), textarea, select, [contenteditable]")) {
        if (e.key === "Escape") at.blur();
        return;
      }
      const field = ENQUIRY_KEYS[e.key.toLowerCase()]?.[0];
      const box = only ? root.current : (at.closest<HTMLElement>("[data-enquiry]") ?? root.current?.querySelector<HTMLElement>("[data-enquiry]:hover"));
      if (!field || !box) return;
      e.preventDefault();
      const el = box.querySelector<HTMLElement>(`[data-key="${field}"]`);
      if (el) open(el);
      else if (!only) router.push(`/admin/enquiries/${box.dataset.enquiry}/#${field}`);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // Arriving from a shortcut on another screen
  useEffect(() => {
    if (only && window.location.hash) root.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(window.location.hash.slice(1))}"]`)?.focus();
  }, [only, root]);
}
