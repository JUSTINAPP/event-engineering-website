"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { fillDetails } from "@/lib/admin/actions";
import type { FieldName, FieldOptions, SaveState } from "@/lib/admin/job";
import { problem } from "@/lib/admin/signed-out";
import { JobField } from "./JobField";
import { useSafetyNets, useUnsaved } from "./SafetyNets";

export type Ask = {
  field: FieldName;
  /** What it is now, when there's a question about it */
  value?: unknown;
  question?: string;
  /** A likely answer: tap to use it */
  maybe?: { value: unknown; label: string; why?: string };
  help?: string;
};

/** What's missing from one job. The row goes away once there's nothing left to ask. */
export function DetailsRow({ id, title, asks, options }: { id: number; title: string; asks: Ask[]; options: FieldOptions }) {
  const [state, setState] = useState<SaveState>({ status: "idle" });
  const [used, setUsed] = useState<FieldName[]>([]);
  const [pending, start] = useTransition();
  const { toast } = useSafetyNets();
  const [, setDirty] = useUnsaved();

  return (
    <form
      className="admin__card admin__form"
      onChange={() => setDirty(true)}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const done = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === "done";
        start(async () => {
          const next = await fillDetails(id, data, done).catch((e): SaveState => ({ status: "error", message: problem(e) }));
          if (next.status === "saved") toast({ message: next.message!, undo: next.undo });
          start(() => {
            setState(next.status === "saved" ? { status: "idle" } : next);
            if (next.status === "saved") setDirty(false);
          });
        });
      }}
    >
      <h2>
        <Link href={`/admin/jobs/${id}/`}>{title}</Link>
      </h2>
      <div className="admin__gaps">
        {asks.map(({ field, value, question, maybe, help }) => (
          <div key={field} className={field === "location" ? "admin__wide" : undefined}>
            <input type="hidden" name="asked" value={field} />
            {question && <input type="hidden" name="question" value={field} />}
            <JobField
              key={String(used.includes(field))}
              field={field}
              value={used.includes(field) ? maybe!.value : value}
              options={options}
              onEdit={() => setDirty(true)}
            />
            {question && <p className="admin__help">{question}</p>}
            {maybe && !used.includes(field) && (
              <button
                type="button"
                className="admin__chip"
                onClick={() => {
                  setUsed([...used, field]);
                  setDirty(true);
                }}
              >
                Maybe {maybe.label}?
              </button>
            )}
            {maybe?.why && <p className="admin__help">{maybe.why}</p>}
            {help && <p className="admin__help">{help}</p>}
            {state.errors?.[field] && <span className="admin__error">{state.errors[field]}</span>}
          </div>
        ))}
      </div>
      <div className="admin__save">
        <button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </button>
        <button type="submit" value="done" className="admin__link" disabled={pending}>
          Save, and don’t ask about the rest
        </button>
        <span role="status" className="admin__error">
          {state.message}
        </span>
      </div>
    </form>
  );
}
