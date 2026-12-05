"use server";

import { refresh, updateTag } from "next/cache";
import { requireStaff } from "./auth";
import { lastEdit } from "./edits";
import { isRecordTable, RECORDS } from "./records";

export type Result = { message: string; undo?: number; ok: boolean };

/** Show the change in /admin and on the public pages. */
function refreshAll() {
  updateTag("projects");
  updateTag("taxonomies");
  refresh();
}

const failed = (what: string, e: { message: string }): Result => {
  console.error(`${what}:`, e.message);
  return { ok: false, message: "Sorry, that didn't work. Please try again." };
};

/** Take back a change, if nobody has changed the record since. */
export async function undoChange(id: number): Promise<Result> {
  const { db } = await requireStaff();
  const { data: done, error } = await db.rpc("restore_version", { change_id: id, undo: true });
  if (error) return failed("Undo", error);
  if (!done) return { ok: false, message: "It's been changed again since, so it can't be undone here. See its history." };
  refreshAll();
  return { ok: true, message: "Undone." };
}

/** Put a record back to how it was after a change in its history. */
export async function restoreVersion(id: number, table: string, record: string): Promise<Result> {
  const { db, id: me } = await requireStaff();
  if (!isRecordTable(table)) return { ok: false, message: "Nothing to restore." };
  const { data: done, error } = await db.rpc("restore_version", { change_id: id });
  if (error) return failed("Restore", error);
  if (!done) return { ok: false, message: "That version can't be restored any more." };
  refreshAll();
  const edit = await lastEdit(db, table, record);
  return { ok: true, message: "Restored.", undo: edit?.user_id === me ? edit.id : undefined };
}

export async function moveToBin(table: string, record: string): Promise<Result> {
  const { db, id: me } = await requireStaff();
  if (!isRecordTable(table)) return { ok: false, message: "That can't be deleted." };
  const { error } = await db.from(table).update({ deleted_at: new Date().toISOString() }).eq("id", record).is("deleted_at", null);
  if (error) return failed("Bin", error);
  refreshAll();
  const edit = await lastEdit(db, table, record);
  return { ok: true, message: `Moved the ${RECORDS[table].name} to the bin.`, undo: edit?.user_id === me ? edit.id : undefined };
}

export async function takeOutOfBin(table: string, record: string): Promise<Result> {
  const { db } = await requireStaff();
  if (!isRecordTable(table)) return { ok: false, message: "Nothing to restore." };
  const { error } = await db.from(table).update({ deleted_at: null }).eq("id", record);
  if (error) return failed("Restore from bin", error);
  refreshAll();
  return { ok: true, message: `Restored the ${RECORDS[table].name}.` };
}
