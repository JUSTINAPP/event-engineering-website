/** Every table as JSON and CSV in a zip. Used by /admin/export/ and `npm run db:export`. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { strToU8, zipSync } from "fflate";

type Row = Record<string, unknown>;

function cell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let s = typeof value === "object" ? JSON.stringify(value) : String(value);
  // Spreadsheets run text starting with these as a formula, and the public can type anything
  // into the enquiry form. Plain numbers and phone numbers are left alone.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s) && !/^[+-]?[\d\s().-]+$/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export function toCsv(rows: Row[]): string {
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  // The first character tells Excel it's UTF-8
  return "﻿" + [cols.map(cell), ...rows.map((r) => cols.map((c) => cell(r[c])))].map((r) => r.join(",")).join("\r\n") + "\r\n";
}

export async function exportZip(db: SupabaseClient): Promise<{ name: string; zip: Uint8Array<ArrayBuffer>; counts: Record<string, number> }> {
  const { data, error } = await db.rpc("export_tables");
  if (error) throw new Error(`export_tables: ${error.message}`);
  const tables = data as { name: string; rows: Row[] }[];
  const date = new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" }); // 2026-12-05
  const folder = `event-engineering-${date}`;
  const files = tables.flatMap(({ name, rows }) => [
    [`${folder}/json/${name}.json`, strToU8(JSON.stringify(rows, null, 2))],
    [`${folder}/csv/${name}.csv`, strToU8(toCsv(rows))],
  ]);
  return {
    name: `${folder}.zip`,
    zip: zipSync(Object.fromEntries(files)) as Uint8Array<ArrayBuffer>,
    counts: Object.fromEntries(tables.map((t) => [t.name, t.rows.length])),
  };
}
