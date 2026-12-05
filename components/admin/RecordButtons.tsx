"use client";

import { useTransition } from "react";
import { moveToBin, restoreVersion, takeOutOfBin, type Result } from "@/lib/admin/undo";
import { useSafetyNets } from "./SafetyNets";

/** Run an action, then say how it went, with Undo. */
function useAction() {
  const { toast } = useSafetyNets();
  const [pending, start] = useTransition();
  const run = (action: () => Promise<Result>) =>
    start(async () => toast(await action().catch((): Result => ({ ok: false, message: "Sorry, that didn't work. Please try again." }))));
  return [pending, run] as const;
}

export function BinButton({ table, id, name, note }: { table: string; id: string; name: string; note?: string }) {
  const { ask } = useSafetyNets();
  const [pending, run] = useAction();
  return (
    <button
      type="button"
      className="admin__link admin__danger"
      disabled={pending}
      onClick={async () => {
        const text = `Move “${name}” to the bin? ${note ?? ""} You can restore it for 30 days.`;
        if (await ask({ text: text.replace(/\s+/g, " "), yes: "Move to bin" })) run(() => moveToBin(table, id));
      }}
    >
      {pending ? "Moving…" : "Move to bin"}
    </button>
  );
}

export function UnbinButton({ table, id }: { table: string; id: string }) {
  const [pending, run] = useAction();
  return (
    <button type="button" disabled={pending} onClick={() => run(() => takeOutOfBin(table, id))}>
      {pending ? "Restoring…" : "Restore"}
    </button>
  );
}

export function RestoreButton({ change, table, id, changes }: { change: number; table: string; id: string; changes: string[] }) {
  const { ask } = useSafetyNets();
  const [pending, run] = useAction();
  return (
    <button
      type="button"
      className="admin__link"
      disabled={pending}
      onClick={async () => {
        if (await ask({ text: "Restore this version? This will:", details: changes, yes: "Restore" })) run(() => restoreVersion(change, table, id));
      }}
    >
      {pending ? "Restoring…" : "Restore this version"}
    </button>
  );
}
