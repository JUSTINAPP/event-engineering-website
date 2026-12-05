import Link from "next/link";
import { notFound } from "next/navigation";
import { Empty, PageHead } from "@/components/admin/Page";
import { RestoreButton } from "@/components/admin/RecordButtons";
import { requireStaff } from "@/lib/admin/auth";
import { namesById, staffNames } from "@/lib/admin/enquiries";
import { describe, willChange, type Change } from "@/lib/admin/history";
import { isRecordTable, RECORDS } from "@/lib/admin/records";
import { ago } from "@/lib/format";

export const metadata = { title: "History" };
export const instant = false;

const LIMIT = 100;

export default async function HistoryPage({ params }: PageProps<"/admin/history/[table]/[id]">) {
  const { db } = await requireStaff();
  const { table, id } = await params;
  if (!isRecordTable(table)) notFound();
  const { data, error } = await db
    .from("audit_log")
    .select("id, at, table_name, row_id, action, user_name, before, after")
    .eq("table_name", table)
    .eq("row_id", id)
    .order("id", { ascending: false })
    .limit(LIMIT);
  if (error) throw new Error(`audit_log: ${error.message}`);
  const changes = data as Change[];
  const people = table === "form_submissions" ? namesById(await staffNames(db)) : {};
  const current = changes[0]?.after;
  const page = RECORDS[table].page(id);
  return (
    <>
      <PageHead record title={current ? RECORDS[table].title(current) : "History"} />
      <nav className="admin__tabs" aria-label="Record">
        {page && <Link href={page}>{table === "projects" ? "Edit" : "Back"}</Link>}
        <span aria-current="page">History</span>
      </nav>
      {!changes.length && (
        <Empty title="No history yet">
          <p>Changes show up here as people make them.</p>
        </Empty>
      )}
      <ul className="admin__rows" hidden={!changes.length}>
        {changes.map((c) => {
          const restore = current && c.after ? willChange(current, c.after, people) : [];
          const full = new Date(c.at).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short", timeZone: "Australia/Sydney" });
          return (
            <li key={c.id}>
              <div>
                {describe(c, people)}
                <p className="admin__help">
                  <time dateTime={c.at} title={full}>
                    {ago(c.at)}
                  </time>
                </p>
              </div>
              {restore.length > 0 && <RestoreButton change={c.id} latest={changes[0].id} table={table} id={id} changes={restore} />}
            </li>
          );
        })}
      </ul>
      {changes.length === LIMIT && <p className="admin__help">Showing the latest {LIMIT} changes.</p>}
    </>
  );
}
