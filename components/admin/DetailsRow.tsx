"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { fillDetails } from "@/lib/admin/actions";
import type { DetailField, SaveState } from "@/lib/admin/job";
import { JOB_TYPE_NAMES, type JobType } from "@/lib/content/job-types";
import { useSafetyNets, useUnsaved } from "./SafetyNets";
import { TypeChecks } from "./TypeChecks";

export type Hints = { client?: string; location?: string; year?: number; types?: JobType[] };

const LABELS = { client: "Client", location: "Location", year: "Year" };

/** One job's blank details. The row goes away once nothing is missing. */
export function DetailsRow(props: { id: number; title: string; missing: DetailField[]; hints: Hints; published: string }) {
  const { id, title, missing, hints, published } = props;
  const form = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<SaveState>({ status: "idle" });
  const [pending, start] = useTransition();
  const { toast } = useSafetyNets();
  const [, setDirty] = useUnsaved();

  const use = (field: DetailField) => {
    form.current!.querySelectorAll<HTMLInputElement>(`[name="${field}"]`).forEach((input) => {
      if (field === "types") input.checked = hints.types!.includes(input.value as JobType);
      else input.value = String(hints[field]);
    });
    setDirty(true);
  };
  const hint = (field: DetailField) => {
    const value = hints[field];
    if (!value || (Array.isArray(value) && !value.length)) return null;
    return (
      <button type="button" className="admin__link" onClick={() => use(field)}>
        Maybe {Array.isArray(value) ? value.map((t) => JOB_TYPE_NAMES[t]).join(", ") : value}
      </button>
    );
  };

  return (
    <form
      ref={form}
      className="admin__form"
      onChange={() => setDirty(true)}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        start(async () => {
          const next = await fillDetails(id, data).catch((): SaveState => ({ status: "error", message: "Sorry, that didn't save. Please try again." }));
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
        {missing.map((field) =>
          field === "types" ? (
            <div key={field}>
              <TypeChecks />
              {hint(field)}
            </div>
          ) : (
            <div key={field}>
              <label>
                {LABELS[field]}
                <input name={field} inputMode={field === "year" ? "numeric" : undefined} maxLength={field === "year" ? 4 : 200} />
              </label>
              {hint(field) ?? (field === "year" && <span className="admin__help">Page published in {published}</span>)}
              {state.errors?.[field] && <span className="admin__error">{state.errors[field]}</span>}
            </div>
          ),
        )}
      </div>
      <div className="admin__save">
        <button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </button>
        <span role="status">{state.message}</span>
      </div>
    </form>
  );
}
