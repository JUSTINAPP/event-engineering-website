"use client";

import { useTransition } from "react";
import { moveToBin, restoreVersion, takeOutOfBin, type Result } from "@/lib/admin/undo";
import { problem } from "@/lib/admin/signed-out";
import { useSafetyNets } from "./SafetyNets";

/** Run an action, then say how it went, with Undo. */
function useAction() {
  const { toast } = useSafetyNets();
  const [pending, start] = useTransition();
  const run = (action: () => Promise<Result>) =>
    start(async () => toast(await action().catch((e): Result => ({ ok: false, message: problem(e, "Sorry, that didn't work. Please try again.") }))));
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
        const text = [note, "You can restore it for 30 days."].filter(Boolean).join(" ");
        if (await ask({ title: `Move “${name}” to the bin?`, text, yes: "Move to bin", danger: true })) run(() => moveToBin(table, id));
      }}
    >
      {pending ? "Moving…" : "Move to bin"}
    </button>
  );
}

export function UnbinButton({ table, id }: { table: string; id: string }) {
  const [pending, run] = useAction();
  return (
    <button type="button" className="admin__quiet" disabled={pending} onClick={() => run(() => takeOutOfBin(table, id))}>
      {pending ? "Restoring…" : "Restore"}
    </button>
  );
}

export function RestoreButton({ change, latest, table, id, changes }: { change: number; /** The newest change the page shows */ latest: number; table: string; id: string; changes: string[] }) {
  const { ask } = useSafetyNets();
  const [pending, run] = useAction();
  return (
    <button
      type="button"
      className="admin__link"
      disabled={pending}
      onClick={async () => {
        if (await ask({ title: "Restore this version?", text: "This will:", details: changes, yes: "Restore" })) run(() => restoreVersion(change, table, id, latest));
      }}
    >
      {pending ? "Restoring…" : "Restore this version"}
    </button>
  );
}
