"use client";

import { useSyncExternalStore } from "react";
import { SHORTCUTS } from "@/lib/admin/shortcuts";
import { Dialog } from "./Dialog";

const never = () => () => {};

/** A shortcut's keys: ⌘K on a Mac, Ctrl K on Windows. */
export function Keys({ keys }: { keys: string }) {
  const mac = useSyncExternalStore(never, () => /Mac|iPhone|iPad/.test(navigator.platform), () => true);
  return <kbd>{keys.replace("Mod ", mac ? "⌘" : "Ctrl ")}</kbd>;
}

/** The cheat sheet. Press ? on any screen. */
export function ShortcutList({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Keyboard shortcuts" onCancel={onClose}>
      {Object.entries(SHORTCUTS).map(([where, keys]) => (
        <section key={where} className="admin__shortcuts">
          <h3>{where}</h3>
          {where === "On an enquiry" && <p className="admin__help">Point at one, or Tab to it, then press:</p>}
          <dl>
            {keys.map(([key, what]) => (
              <div key={key}>
                <dt>
                  <Keys keys={key} />
                </dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <div className="admin__save">
        <button type="button" className="admin__quiet" data-focus onClick={onClose}>
          Close
        </button>
      </div>
    </Dialog>
  );
}
