"use server";

import { refresh } from "next/cache";
import { fileProblem, safeName, type FileInfo } from "../forms/files";
import { PROJECT_TYPES } from "../forms/validate";
import { requireStaff, type StaffDb } from "./auth";
import { lastEdit, lastEdits, undoable, undoableAll } from "./edits";
import { getEnquiry, staffNames } from "./enquiries";
import { enquiryName, eventDate, isStage, money, shortDate, STAGES, sydneyDate, toPlace, workday, type EnquiryPatch } from "./enquiry";
import { isDate } from "./fields";
import { isJobType, placeText } from "./job";
import { jobPage, newSlug } from "./jobs";
import type { Result } from "./undo";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const MAX_BULK = 100;
const BUCKET = "enquiry-files";

const failed = (what: string, e: { message: string }): Result => {
  console.error(`${what}:`, e.message);
  return { ok: false, message: "Sorry, that didn't save. Please try again." };
};
const GONE: Result = { ok: false, message: "This enquiry no longer exists." };
const INVALID: Result = { ok: false, message: "That can't be saved. Please check it and try again." };

const isText = (v: unknown, max: number): v is string => typeof v === "string" && !!v.trim() && v.length <= max;

/** The browser can send anything, so only these fields get through, and only with values that make sense. */
function readPatch(patch: EnquiryPatch): EnquiryPatch | null {
  const out: EnquiryPatch = {};
  if (patch.stage !== undefined) {
    if (!isStage(patch.stage) || (patch.stage === "lost" && !isText(patch.lost_reason, 200))) return null;
    out.stage = patch.stage;
    out.lost_reason = patch.stage === "lost" ? patch.lost_reason!.trim() : null;
  }
  if (patch.assigned_to !== undefined) {
    if (patch.assigned_to !== null && !UUID.test(patch.assigned_to)) return null;
    out.assigned_to = patch.assigned_to;
  }
  for (const key of ["follow_up_on", "event_on"] as const) {
    const date = patch[key];
    if (date === undefined) continue;
    if (date !== null && !isDate(date)) return null;
    out[key] = date;
  }
  if (patch.client !== undefined) {
    if (patch.client !== null && !isText(patch.client, 200)) return null;
    out.client = patch.client?.trim() ?? null;
  }
  if (patch.quote_value !== undefined) {
    const value = patch.quote_value;
    if (value !== null && !(typeof value === "number" && value >= 0 && value < 1e9)) return null;
    out.quote_value = value;
  }
  return Object.keys(out).length ? out : null;
}

/** "Moved Alex to Quoted." */
async function whatChanged(db: StaffDb, name: string, patch: EnquiryPatch): Promise<string> {
  if (patch.stage) return `Moved ${name} to ${STAGES[patch.stage]}${patch.quote_value ? ` at ${money(patch.quote_value)}` : ""}.`;
  if (patch.assigned_to) return `Assigned ${name} to ${(await staffNames(db)).find((p) => p.user_id === patch.assigned_to)?.name ?? "them"}.`;
  if (patch.assigned_to === null) return `Nobody is handling ${name} now.`;
  if (patch.follow_up_on) return `Follow up with ${name} on ${shortDate(patch.follow_up_on)}.`;
  if (patch.follow_up_on === null) return `No more follow-ups for ${name}.`;
  if (patch.event_on !== undefined) return `Changed ${name}'s event date.`;
  if (patch.quote_value !== undefined) return `Changed ${name}'s quote${patch.quote_value === null ? "" : ` to ${money(patch.quote_value)}`}.`;
  return patch.client ? `Linked ${name} to ${patch.client}.` : `Unlinked ${name} from their client.`;
}

/** Change an enquiry's status, dates, quote, client or who's handling it. */
export async function updateEnquiry(id: string, changes: EnquiryPatch): Promise<Result> {
  const { db, id: me } = await requireStaff();
  const patch = readPatch(changes);
  if (!patch || !UUID.test(id)) return INVALID;
  const before = await lastEdit(db, "form_submissions", id);
  const { data, error } = await db.from("form_submissions").update(patch).eq("id", id).is("deleted_at", null).select("name, email").maybeSingle();
  if (error) return failed("Enquiry", error);
  if (!data) return GONE;
  refresh();
  return { ok: true, message: await whatChanged(db, enquiryName(data), patch), undo: await undoable(db, "form_submissions", me, id, before?.id) };
}

/** After replying: it's contacted, someone's handling it, and there's a date to follow up. Leaves anything already set. */
export async function markReplied(id: string): Promise<Result> {
  const { db, id: me } = await requireStaff();
  const enquiry = UUID.test(id) ? await getEnquiry(db, id) : null;
  if (!enquiry || enquiry.deleted_at) return GONE;
  const today = sydneyDate();
  const patch: EnquiryPatch = {};
  if (enquiry.stage === "new") patch.stage = "contacted";
  if (!enquiry.assigned_to) patch.assigned_to = me;
  if (!enquiry.follow_up_on || enquiry.follow_up_on <= today) patch.follow_up_on = workday(today, 3);
  if (!Object.keys(patch).length) return { ok: true, message: "Nothing to change: it's already being followed up." };
  const before = await lastEdit(db, "form_submissions", id);
  const { error } = await db.from("form_submissions").update(patch).eq("id", id).is("deleted_at", null);
  if (error) return failed("Reply", error);
  refresh();
  const follow = patch.follow_up_on ?? enquiry.follow_up_on!;
  return { ok: true, message: `Marked as replied. Follow up on ${shortDate(follow)}.`, undo: await undoable(db, "form_submissions", me, id, before?.id) };
}

/** Assign or bin several enquiries, with one undo for them all. */
export async function changeMany(ids: string[], change: { assigned_to: string | null } | "bin"): Promise<Result> {
  const { db, id: me } = await requireStaff();
  if (!Array.isArray(ids) || !ids.length || !ids.every((id) => UUID.test(id))) return INVALID;
  if (ids.length > MAX_BULK) return { ok: false, message: `Please choose up to ${MAX_BULK} at a time.` };
  const patch = change === "bin" ? { deleted_at: new Date().toISOString() } : readPatch({ assigned_to: change.assigned_to });
  if (!patch) return INVALID;
  const before = await lastEdits(db, "form_submissions", ids);
  const { data, error } = await db.from("form_submissions").update(patch).in("id", ids).is("deleted_at", null).select("id");
  if (error) return failed("Enquiries", error);
  refresh();
  const many = `${data.length} ${data.length === 1 ? "enquiry" : "enquiries"}`;
  const person = change !== "bin" && change.assigned_to && (await staffNames(db)).find((p) => p.user_id === change.assigned_to)?.name;
  const message = change === "bin" ? `Moved ${many} to the bin.` : person ? `Assigned ${many} to ${person}.` : `Unassigned ${many}.`;
  return { ok: true, message, undo: await undoableAll(db, "form_submissions", me, before, ids) };
}

export async function addNote(id: string, body: string): Promise<Result> {
  const { db, id: me } = await requireStaff();
  if (!UUID.test(id)) return GONE;
  if (!isText(body, 5000)) return { ok: false, message: "Please write a note of up to 5,000 characters." };
  const { data, error } = await db.from("enquiry_notes").insert({ enquiry_id: id, body: body.trim() }).select("id").single();
  if (error) return failed("Note", error);
  refresh();
  return { ok: true, message: "Added the note.", undo: await undoable(db, "enquiry_notes", me, data.id) };
}

// ---------------------------------------------------------------- files

export type UploadLinks = { links: { path: string; url: string }[] } | { problem: string };

/** One-time links for the browser to upload files with, straight to the private bucket. */
export async function fileUploads(files: FileInfo[]): Promise<UploadLinks> {
  const { db } = await requireStaff();
  const problem = !Array.isArray(files) || !files.length || files.length > 10 ? "Please add up to 10 files at a time." : files.map(fileProblem).find(Boolean);
  if (problem) return { problem };
  const links = await Promise.all(
    files.map(async (f) => {
      const path = `staff/${crypto.randomUUID()}/${safeName(f.name)}`;
      const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error) throw new Error(`Enquiry file link: ${error.message}`);
      return { path, url: data.signedUrl };
    }),
  );
  return { links };
}

/** Attach files that have finished uploading. */
export async function attachFiles(id: string, files: { path: string; name: string }[]): Promise<Result> {
  const { db, id: me } = await requireStaff();
  if (!UUID.test(id) || !Array.isArray(files) || !files.length || files.length > 10) return INVALID;
  const uploaded = await Promise.all(files.map(async (f) => !(await db.storage.from(BUCKET).info(String(f.path))).error));
  if (uploaded.includes(false)) return { ok: false, message: "Those files didn't upload. Please try again." };
  const rows = files.map((f) => ({ enquiry_id: id, path: f.path, name: String(f.name).slice(-200) }));
  const { data, error } = await db.from("enquiry_files").insert(rows).select("id");
  if (error) return failed("Enquiry files", error);
  refresh();
  const message = files.length === 1 ? `Attached ${rows[0].name}.` : `Attached ${files.length} files.`;
  return { ok: true, message, undo: await undoableAll(db, "enquiry_files", me, new Map(), data.map((f) => f.id)) };
}

// ---------------------------------------------------------------- templates and saved filters

export async function saveTemplate(id: number | null, name: string, body: string): Promise<Result> {
  const { db, id: me } = await requireStaff();
  if (!isText(name, 80) || !isText(body, 5000)) return { ok: false, message: "Please give it a name and some text." };
  const row = { name: name.trim(), body: body.trim() };
  const before = id === null ? null : await lastEdit(db, "reply_templates", id);
  const table = db.from("reply_templates");
  const { data, error } = await (id === null ? table.insert(row) : table.update(row).eq("id", id).is("deleted_at", null)).select("id").maybeSingle();
  if (error) return failed("Template", error);
  if (!data) return { ok: false, message: "This template is in the bin." };
  refresh();
  return { ok: true, message: `${id === null ? "Added" : "Saved"} “${row.name}”.`, undo: await undoable(db, "reply_templates", me, data.id, before?.id) };
}

export async function saveFilter(name: string, query: string): Promise<Result> {
  const { db, id: me } = await requireStaff();
  if (!isText(name, 80) || typeof query !== "string" || query.length > 1000) return { ok: false, message: "Please give it a name." };
  const { data, error } = await db.from("saved_filters").insert({ name: name.trim(), query }).select("id").single();
  if (error) return failed("Filter", error);
  refresh();
  return { ok: true, message: `Saved “${name.trim()}”.`, undo: await undoable(db, "saved_filters", me, data.id) };
}

// ---------------------------------------------------------------- jobs

/**
 * Make a draft job from an enquiry, and mark the enquiry won. The message isn't copied:
 * what's on a job can end up on the website.
 */
export async function convertToJob(id: string): Promise<Result & { job?: number }> {
  const { db } = await requireStaff();
  const enquiry = UUID.test(id) ? await getEnquiry(db, id) : null;
  if (!enquiry || enquiry.deleted_at) return GONE;
  if (enquiry.job && !enquiry.job.deleted_at) return { ok: false, message: "This enquiry already has a job." };

  const { fields, type, company } = enquiry;
  const client = enquiry.client ?? company;
  const place = fields.location ? toPlace(fields.location) : null;
  const start_date = isDate(eventDate(enquiry) ?? "") ? eventDate(enquiry) : null;
  const end_date = start_date && isDate(fields.end_date ?? "") && fields.end_date >= start_date ? fields.end_date : null;
  const title = [client ?? enquiryName(enquiry), type && type !== "other" && PROJECT_TYPES[type]].filter(Boolean).join(" – ").slice(0, 200);
  const job = {
    title,
    client,
    location: place && placeText(place),
    year: start_date ? Number(start_date.slice(0, 4)) : null,
    featured_image: null,
  };
  const slug = await newSlug(db, title);
  const { data: added, error } = await db
    .from("projects")
    .insert({
      ...job,
      places: place ? [place] : [],
      types: isJobType(type) ? [type] : [],
      start_date,
      end_date,
      show_on_website: false,
      sections: jobPage(job, []),
      modified_at: new Date().toISOString().slice(0, 19),
      slug,
      path: `/project/${slug}/`,
    })
    .select("id")
    .single();
  if (error) return failed("Job from enquiry", error);

  // Only if nobody else made its job in the meantime
  const link = db.from("form_submissions").update({ project_id: added.id, stage: "won", lost_reason: null, follow_up_on: null }).eq("id", id);
  const linked = await (enquiry.project_id === null ? link.is("project_id", null) : link.eq("project_id", enquiry.project_id)).select("id");
  if (linked.error || !linked.data.length) {
    await db.from("projects").update({ deleted_at: new Date().toISOString() }).eq("id", added.id);
    return linked.error ? failed("Linking a job", linked.error) : { ok: false, message: "Someone else just made a job from this enquiry." };
  }
  refresh();
  // Undo puts the enquiry back and the job in the bin
  const edits = await Promise.all([lastEdit(db, "form_submissions", id), lastEdit(db, "projects", added.id)]);
  return { ok: true, message: "Made a draft job. It's not on the website.", job: added.id as number, undo: edits.flatMap((e) => (e ? [e.id] : [])) };
}
