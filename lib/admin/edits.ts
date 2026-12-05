import "server-only";
import type { StaffDb } from "./auth";
import type { RecordTable } from "./records";

export type LastEdit = { id: number; at: string; action: string; user_id: string | null; user_name: string | null };

const COLS = "id, row_id, at, action, user_id, user_name";

/** The latest change to each of these records, by record id. */
export async function lastEdits(db: StaffDb, table: RecordTable, ids: (string | number)[]): Promise<Map<string, LastEdit>> {
  const { data, error } = await db.from("last_edits").select(COLS).eq("table_name", table).in("row_id", ids.map(String));
  if (error) throw new Error(`last_edits: ${error.message}`);
  return new Map((data as (LastEdit & { row_id: string })[]).map((e) => [e.row_id, e]));
}

export async function lastEdit(db: StaffDb, table: RecordTable, id: string | number): Promise<LastEdit | null> {
  const { data, error } = await db.from("last_edits").select(COLS).eq("table_name", table).eq("row_id", String(id)).maybeSingle();
  if (error) throw new Error(`last_edits: ${error.message}`);
  return data as LastEdit | null;
}

/** The change just made to a record, so it can be undone. Not if saving changed nothing, or someone else has edited it since. */
export async function undoable(db: StaffDb, table: RecordTable, me: string, id: string | number, before?: number): Promise<number | undefined> {
  const edit = await lastEdit(db, table, id);
  return edit && edit.id !== before && edit.user_id === me ? edit.id : undefined;
}

/** The changes just made to several records at once, so they can be undone together. */
export async function undoableAll(db: StaffDb, table: RecordTable, me: string, before: Map<string, LastEdit>, ids: (string | number)[]): Promise<number[] | undefined> {
  const now = await lastEdits(db, table, ids);
  const made = [...now].flatMap(([id, e]) => (e.user_id === me && e.id !== before.get(id)?.id ? [e.id] : []));
  return made.length ? made : undefined;
}
