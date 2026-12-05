/**
 * The records staff can edit, for the history, bin and undo.
 * When a migration calls protect_table() on a new table, add it here too.
 */
type Row = Record<string, unknown>;

export const RECORDS = {
  projects: { name: "job", title: (r: Row) => String(r.title), page: (id: string) => `/admin/jobs/${id}/` },
  form_submissions: { name: "enquiry", title: (r: Row) => String(r.name || r.email), page: (id: string) => `/admin/enquiries/${id}/` },
  enquiry_files: { name: "file", title: (r: Row) => String(r.name), page: () => null },
  reply_templates: { name: "reply template", title: (r: Row) => String(r.name), page: () => "/admin/enquiries/templates/" },
  saved_filters: { name: "saved filter", title: (r: Row) => String(r.name), page: () => "/admin/enquiries/list/" },
  enquiry_notes: { name: "note", title: (r: Row) => String(r.body).slice(0, 80), page: () => null },
  media: { name: "image", title: (r: Row) => String(r.title || r.file_name), page: () => null },
  shares: { name: "shared link", title: (r: Row) => String(r.label || r.note || "Shared link").slice(0, 80), page: () => "/finder/" },
} satisfies Record<string, { name: string; title: (r: Row) => string; page: (id: string) => string | null }>;

export type RecordTable = keyof typeof RECORDS;

export const isRecordTable = (v: unknown): v is RecordTable => typeof v === "string" && Object.hasOwn(RECORDS, v);

/** How long things stay in the bin. */
export const BIN_DAYS = 30;

export const historyPath = (table: RecordTable, id: string | number) => `/admin/history/${table}/${id}/`;
