/**
 * The records staff can edit, for the history, bin and undo.
 * When a migration calls protect_table() on a new table, add it here too.
 */
type Row = Record<string, unknown>;

export const RECORDS = {
  projects: { name: "job", title: (r: Row) => String(r.title), page: (id: string) => `/admin/jobs/${id}/` },
  form_submissions: { name: "enquiry", title: (r: Row) => String(r.name || r.email), page: () => "/admin/enquiries/" },
  media: { name: "image", title: (r: Row) => String(r.title || r.file_name), page: () => null },
} satisfies Record<string, { name: string; title: (r: Row) => string; page: (id: string) => string | null }>;

export type RecordTable = keyof typeof RECORDS;

export const isRecordTable = (v: unknown): v is RecordTable => typeof v === "string" && Object.hasOwn(RECORDS, v);

/** How long things stay in the bin. */
export const BIN_DAYS = 30;

export const historyPath = (table: RecordTable, id: string | number) => `/admin/history/${table}/${id}/`;
