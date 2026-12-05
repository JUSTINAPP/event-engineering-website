import Link from "next/link";
import { UnbinButton } from "@/components/admin/RecordButtons";
import { requireStaff } from "@/lib/admin/auth";
import { lastEdits } from "@/lib/admin/edits";
import { BIN_DAYS, historyPath, RECORDS, type RecordTable } from "@/lib/admin/records";
import { ago } from "@/lib/format";

export const metadata = { title: "Bin" };
export const instant = false;

const DAY = 24 * 60 * 60 * 1000;

export default async function BinPage() {
  const { db } = await requireStaff();
  const tables = Object.keys(RECORDS) as RecordTable[];
  const now = new Date().getTime();
  const items = (
    await Promise.all(
      tables.map(async (table) => {
        const { data, error } = await db.from(table).select("*").not("deleted_at", "is", null).order("deleted_at", { ascending: false }).limit(100);
        if (error) throw new Error(`${table}: ${error.message}`);
        const edits = await lastEdits(db, table, data.map((r) => r.id));
        return (data as Record<string, unknown>[]).map((r) => {
          const deleted = String(r.deleted_at);
          return {
            table,
            id: String(r.id),
            title: RECORDS[table].title(r),
            by: edits.get(String(r.id))?.user_name ?? "a script",
            deleted,
            days: Math.max(0, Math.ceil((Date.parse(deleted) + BIN_DAYS * DAY - now) / DAY)),
          };
        });
      }),
    )
  )
    .flat()
    .sort((a, b) => b.deleted.localeCompare(a.deleted));
  return (
    <>
      <h1>Bin</h1>
      <p className="admin__help">Things are deleted for good after {BIN_DAYS} days here.</p>
      {!items.length && <p>The bin is empty.</p>}
      <ul className="admin__rows">
        {items.map((i) => (
          <li key={`${i.table}-${i.id}`}>
            <h2>{i.title}</h2>
            <p className="admin__help">
              {RECORDS[i.table].name} · put here by {i.by} {ago(i.deleted)} · {i.days} {i.days === 1 ? "day" : "days"} left
            </p>
            <div className="admin__save">
              <UnbinButton table={i.table} id={i.id} />
              <Link href={historyPath(i.table, i.id)}>History</Link>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
