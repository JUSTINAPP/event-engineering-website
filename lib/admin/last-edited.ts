import type { LastEdit } from "./edits";
import { ago } from "../format";

/** "Last edited by Cooper · 2 min ago" */
export function lastEdited(edit: Pick<LastEdit, "at" | "action" | "user_name"> | null | undefined, form?: boolean): string {
  if (!edit || edit.action === "start") return "No edits yet";
  if (form && edit.action === "add") return "Not edited";
  return `Last edited by ${edit.user_name ?? "the system"} · ${ago(edit.at)}`;
}
