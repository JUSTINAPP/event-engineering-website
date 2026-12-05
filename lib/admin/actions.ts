"use server";

import { updateTag } from "next/cache";
import type { Img } from "../content/types";
import { isDate } from "../forms/validate";
import { requireStaff, type StaffDb } from "./auth";
import { lastEdit, undoable } from "./edits";
import { readFields, readYear, text } from "./fields";
import { describe, type Change } from "./history";
import { DETAIL_FIELDS, isBlank, type FieldName, type Job, type PhotoRef, type SaveState } from "./job";
import { getJob, jobPage, newSlug, type FullJob } from "./jobs";
import { getPhotos, setPhotos } from "./photos";
import { TAG_FIELDS } from "./tags";

const BUCKET = "media";
const MAX_PHOTOS = 60;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Refresh the public pages that show jobs. */
function refreshSite() {
  updateTag("projects");
  updateTag("taxonomies");
}

// ---------------------------------------------------------------- photos

export type PhotoUpload = { id: string; large: string; small: string };

/** One-time links for the browser to upload photos with, in two sizes each. */
export async function photoUploads(count: number): Promise<PhotoUpload[]> {
  const { db } = await requireStaff();
  if (!Number.isInteger(count) || count < 1 || count > MAX_PHOTOS) throw new Error("Too many photos at once");
  const link = async (path: string) => {
    const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error) throw new Error(`Photo upload link: ${error.message}`);
    return data.signedUrl;
  };
  return Promise.all(
    Array.from({ length: count }, async () => {
      const id = crypto.randomUUID();
      const [large, small] = await Promise.all([link(`jobs/${id}/large.jpg`), link(`jobs/${id}/small.jpg`)]);
      return { id, large, small };
    }),
  );
}

/** Turn what the browser sent into images: ones this job already has, or new uploads. Anything else is dropped. */
function toImages(db: StaffDb, refs: PhotoRef[], known: Img[], alt: string): (Img | null)[] {
  const url = (path: string) => db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  return refs.map((ref) => {
    if ("src" in ref) return known.find((i) => i.src === ref.src) ?? null;
    const { upload, width, height } = ref;
    if (!UUID.test(upload) || ![width, height].every((n) => Number.isInteger(n) && n > 0 && n < 10_000)) return null;
    const large = url(`jobs/${upload}/large.jpg`);
    const srcSet = width > 800 ? `${url(`jobs/${upload}/small.jpg`)} 800w, ${large} ${width}w` : undefined;
    return { src: large, alt, width, height, srcSet };
  });
}

// ---------------------------------------------------------------- saving

const failed = (e: { message: string }): SaveState => {
  console.error("Saving a job:", e.message);
  return { status: "error", message: "Sorry, that didn't save. Please try again." };
};

/** What's happened to a job since the change `seen`. Null if nothing has. */
async function newerChanges(db: StaffDb, id: number, seen: number): Promise<SaveState["newer"] | null> {
  const { data, error } = await db.from("audit_log").select("*").eq("table_name", "projects").eq("row_id", String(id)).gt("id", seen).order("id");
  if (error) throw new Error(`audit_log: ${error.message}`);
  return data.length ? { changes: (data as Change[]).map((c) => describe(c)), edit: data.at(-1)!.id } : null;
}

/**
 * Add a job (id null) or save changes to one. `opened` is the latest change (audit_log.id) when
 * it was opened, or for a new job, an id of its own so it's only added once.
 */
export async function saveJob(
  job: number | null,
  data: FormData,
  photos: PhotoRef[],
  cover: PhotoRef | null,
  opened: { edit: number } | { request: string },
): Promise<SaveState & { id?: number }> {
  const { db, id: me } = await requireStaff();
  let id = job;
  if ("request" in opened) {
    if (!UUID.test(opened.request)) return { status: "error", message: "Please reload the page and try again." };
    // Already added, but the connection dropped before the browser heard
    const { data: added } = await db.from("projects").select("id").eq("request_id", opened.request).maybeSingle();
    id = added?.id ?? null;
  }
  const old: FullJob | null = id === null ? null : await getJob(db, id);
  if (id !== null && (!old || old.deleted_at)) return { status: "error", message: "This job no longer exists." };
  // After getJob, so a change made in between is noticed too
  const before = id === null ? undefined : (await lastEdit(db, "projects", id))?.id;
  if (id !== null && "edit" in opened && before !== opened.edit) {
    const newer = await newerChanges(db, id, opened.edit);
    if (newer) return { status: "error", message: "Not saved: this job has changed since you opened it.", newer };
  }

  const errors: Record<string, string> = {};
  const title = text(data, "title");
  if (!title) errors.title = "Please enter a title.";
  if (title.length > 200) errors.title = "Please keep this under 200 characters.";
  const details = readFields(data, ["client", "location", "types", ...TAG_FIELDS], errors, old);
  const start_date = text(data, "start_date") || null;
  const end_date = text(data, "end_date") || null;
  if (start_date && !isDate(start_date)) errors.start_date = "Please enter a valid date.";
  if (end_date && !isDate(end_date)) errors.end_date = "Please enter a valid date.";
  else if (end_date && !start_date) errors.start_date = "Please enter a start date too.";
  else if (end_date && start_date && end_date < start_date) errors.end_date = "The end date is before the start date.";
  const year = start_date && !errors.start_date ? readYear(start_date.slice(0, 4), errors) : readYear(text(data, "year"), errors);
  if (errors.year && start_date) errors.start_date = "Please check the year.";

  if (!Array.isArray(photos) || photos.length > MAX_PHOTOS) errors.photos = `Please use up to ${MAX_PHOTOS} photos.`;
  const known = old ? [...getPhotos(old.sections), ...(old.featured_image ? [old.featured_image] : [])] : [];
  const images = errors.photos ? [] : toImages(db, photos, known, title);
  if (images.includes(null)) errors.photos = "Some photos have changed since you opened this job. Please reload and try again.";
  const featured_image = cover ? toImages(db, [cover], known, title)[0] : null;
  if (cover && !featured_image) errors.photos ??= "Please choose the cover again.";

  const show_on_website = data.get("show_on_website") === "on";
  if (show_on_website && !featured_image) errors.photos ??= "Please add a photo before showing this job on the website.";
  if (Object.keys(errors).length) return { status: "error", message: "Please check the highlighted fields.", errors };

  const gallery = images.filter((i) => i !== null);
  const fields = {
    client: null,
    location: old?.location ?? null,
    ...details,
    title,
    year,
    start_date,
    end_date,
    show_on_website,
    featured_image,
  };
  const row = {
    ...fields,
    sections: old?.wp_path ? setPhotos(old.sections, gallery) : jobPage(fields, gallery),
    modified_at: new Date().toISOString().slice(0, 19),
  };

  let savedId = id;
  if (id === null) {
    const slug = await newSlug(db, title);
    const { data: added, error } = await db.from("projects").insert({ ...row, slug, path: `/project/${slug}/`, ...("request" in opened ? { request_id: opened.request } : {}) }).select("id").single();
    if (error) return failed(error);
    savedId = added.id as number;
  } else {
    const { data: saved, error } = await db.from("projects").update(row).eq("id", id).eq("updated_at", old!.updated_at).select("id");
    if (error) return failed(error);
    if (!saved.length) return { status: "error", message: "Someone else saved this job at the same moment. Please save again." };
  }
  refreshSite();
  return {
    status: "saved",
    id: savedId!,
    message: show_on_website ? "Saved. It's on the website." : "Saved as a draft.",
    undo: await undoable(db, "projects", me, savedId!, before),
  };
}

/**
 * Fill in a job's missing details. Blank answers leave the job as it was, unless `done`
 * says there's nothing more to add. Then nothing asks about them again.
 */
export async function fillDetails(id: number, data: FormData, done: boolean): Promise<SaveState> {
  const { db, id: me } = await requireStaff();
  const [job, before] = await Promise.all([getJob(db, id), lastEdit(db, "projects", id)]);
  if (!job || job.deleted_at) return { status: "error", message: "This job no longer exists." };

  const errors: Record<string, string> = {};
  const known: FieldName[] = [...DETAIL_FIELDS, ...TAG_FIELDS];
  const asked = known.filter((f) => data.getAll("asked").includes(f));
  const answers = readFields(data, asked, errors, job);
  // Asked because it was blank, but someone else has filled it in since
  for (const f of asked) {
    const [now, answer] = [job[f], answers[f]];
    if (!data.getAll("question").includes(f) && !isBlank(now) && !isBlank(answer ?? null) && String(now) !== String(answer)) {
      errors[f] = "Someone else has filled this in since. Reload the page to see it.";
    }
  }
  if (Object.keys(errors).length) return { status: "error", errors };
  const patch: Partial<Job> = Object.fromEntries(Object.entries(answers).filter(([, v]) => v !== null && !(Array.isArray(v) && !v.length)));

  // Questions about details that are already there are answered by saving
  const checked = new Set([...job.checked, ...asked.filter((f) => done || data.getAll("question").includes(f))]);
  if (checked.size > job.checked.length) patch.checked = [...checked];
  if (!Object.keys(patch).length) return { status: "error", message: "Nothing to save yet." };

  const sections = job.wp_path ? {} : { sections: jobPage({ ...job, ...patch }, getPhotos(job.sections)) };
  const { error } = await db.from("projects").update({ ...patch, ...sections }).eq("id", id);
  if (error) return failed(error);
  refreshSite();
  return { status: "saved", message: `Saved ${job.title}.`, undo: await undoable(db, "projects", me, id, before?.id) };
}
