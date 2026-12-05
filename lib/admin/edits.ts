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
