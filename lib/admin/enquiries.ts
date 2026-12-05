import "server-only";
import type { StaffDb } from "./auth";
import type { Enquiry, Person } from "./enquiry";
import { describe, type Change } from "./history";

/** Every enquiry that isn't in the bin, newest first. Not newsletter sign-ups. */
export async function listEnquiries(db: StaffDb): Promise<Enquiry[]> {
  const { data, error } = await db.from("enquiry_list").select("*").order("created_at", { ascending: false }).limit(1000);
  if (error) throw new Error(`enquiry_list: ${error.message}`);
  return data as Enquiry[];
}

export type StaffFile = { id: number; name: string; created_at: string };

export type FullEnquiry = Enquiry & {
  message: string | null;
  fields: Record<string, string>;
  /** The customer's */
  files: string[];
  deleted_at: string | null;
  /** The job it became */
  job: { id: number; title: string; deleted_at: string | null } | null;
  staff_files: StaffFile[];
};

const FULL = `id, name, email, created_at, stage, lost_reason, assigned_to, follow_up_on, client, project_id, event_on, quote_value,
  phone:fields->>phone, company:fields->>company, type:fields->>project_type, start_date:fields->>start_date, preview:message, active_at:created_at,
  message, fields, files, deleted_at, job:projects(id, title, deleted_at), staff_files:enquiry_files(id, name, created_at)`;

export async function getEnquiry(db: StaffDb, id: string): Promise<FullEnquiry | null> {
  const { data, error } = await db.from("form_submissions").select(FULL).eq("form", "contact").eq("id", id).is("enquiry_files.deleted_at", null).maybeSingle();
  if (error) throw new Error(`form_submissions: ${error.message}`);
  return data as unknown as FullEnquiry | null;
}

export type Template = { id: number; name: string; body: string };

export async function listTemplates(db: StaffDb): Promise<Template[]> {
  const { data, error } = await db.from("reply_templates").select("id, name, body").is("deleted_at", null).order("name");
  if (error) throw new Error(`reply_templates: ${error.message}`);
  return data as Template[];
}

export type SavedFilter = { id: number; name: string; query: string };

export async function listFilters(db: StaffDb): Promise<SavedFilter[]> {
  const { data, error } = await db.from("saved_filters").select("id, name, query").is("deleted_at", null).order("name");
  if (error) throw new Error(`saved_filters: ${error.message}`);
  return data as SavedFilter[];
}

export type PastJob = { id: number; title: string; path: string; year: number | null; image: string | null; shared: string[] };

/** Jobs on the website to show a customer: the ones most like their enquiry, or that match `q`. */
export async function jobsForEnquiry(db: StaffDb, id: string, q = ""): Promise<PastJob[]> {
  const { data, error } = await db.rpc("jobs_for_enquiry", { enquiry: id, q });
  if (error) throw new Error(`jobs_for_enquiry: ${error.message}`);
  return data as PastJob[];
}

/** Everyone in /admin, to hand enquiries to. */
export async function staffNames(db: StaffDb): Promise<Person[]> {
  const { data, error } = await db.rpc("staff_names");
  if (error) throw new Error(`staff_names: ${error.message}`);
  return data as Person[];
}

export const namesById = (people: Person[]) => Object.fromEntries(people.map((p) => [p.user_id, p.name]));

/** Every client with a job. */
export async function clientNames(db: StaffDb): Promise<string[]> {
  const { data, error } = await db.from("clients").select("name").order("name");
  if (error) throw new Error(`clients: ${error.message}`);
  return data.map((c) => c.name as string);
}

export type TimelineEntry = { key: string; at: string; text: string; note?: { id: number; body: string } };

/** An enquiry's notes and changes, newest first. */
export async function getTimeline(db: StaffDb, id: string, people: Person[]): Promise<TimelineEntry[]> {
  const [changes, notes] = await Promise.all([
    db
      .from("audit_log")
      .select("id, at, table_name, row_id, action, user_name, before, after")
      .eq("table_name", "form_submissions")
      .eq("row_id", id)
      .order("id", { ascending: false })
      .limit(200),
    db.from("enquiry_notes").select("id, body, created_at").eq("enquiry_id", id).is("deleted_at", null),
  ]);
  if (changes.error) throw new Error(`audit_log: ${changes.error.message}`);
  if (notes.error) throw new Error(`enquiry_notes: ${notes.error.message}`);
  const authors = await db
    .from("audit_log")
    .select("row_id, user_name")
    .eq("table_name", "enquiry_notes")
    .eq("action", "add")
    .in("row_id", notes.data.map((n) => String(n.id)));
  if (authors.error) throw new Error(`audit_log: ${authors.error.message}`);
  const by = new Map(authors.data.map((a) => [a.row_id, a.user_name as string | null]));
  const names = namesById(people);
  return [
    ...(changes.data as Change[]).map((c) => ({ key: `c${c.id}`, at: c.at, text: describe(c, names) })),
    ...notes.data.map((n) => ({
      key: `n${n.id}`,
      at: n.created_at as string,
      text: `${by.get(String(n.id)) ?? "The system"} wrote a note`,
      note: { id: n.id as number, body: n.body as string },
    })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

export type Numbers = {
  new_this_week: number;
  response_hours: number | null;
  responses: number;
  won: number;
  lost: number;
  types: Record<string, number>;
  pipeline: number;
  quoted: number;
  quoted_blank: number;
  won_this_month: number;
  won_this_month_value: number;
  average_job: number | null;
};

export async function enquiryNumbers(db: StaffDb): Promise<Numbers> {
  const { data, error } = await db.rpc("enquiry_numbers");
  if (error) throw new Error(`enquiry_numbers: ${error.message}`);
  return data as Numbers;
}
