"use server";

import { updateTag } from "next/cache";
import type { Img } from "../content/types";
import { requireStaff, type StaffDb } from "./auth";
import { lastEdit } from "./edits";
import { DETAIL_FIELDS, isJobType, type Job, type PhotoRef, type SaveState } from "./job";
import { getJob, jobPage, newSlug, type FullJob } from "./jobs";
import { getPhotos, setPhotos } from "./photos";

const BUCKET = "media";
const MAX_PHOTOS = 60;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const text = (data: FormData, key: string) => String(data.get(key) ?? "").trim();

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

const isDate = (v: string) => /^\d{4}-\d\d-\d\d$/.test(v) && new Date(`${v}T00:00:00Z`).toJSON()?.slice(0, 10) === v;

function checkYear(v: string, errors: Record<string, string>): number | null {
  if (!v) return null;
  const year = Number(v);
  if (Number.isInteger(year) && year >= 1990 && year <= 2100) return year;
  errors.year = "Please enter a year like 2024.";
  return null;
}

function checkLengths(data: FormData, errors: Record<string, string>) {
  for (const key of ["title", "client", "location"]) {
    if (text(data, key).length > 200) errors[key] = "Please keep this under 200 characters.";
  }
}

const failed = (e: { message: string }): SaveState => {
  console.error("Saving a job:", e.message);
  return { status: "error", message: "Sorry, that didn't save. Please try again." };
};

/** The change just made to a job, so it can be undone. Not if saving changed nothing, or someone else has edited it since. */
async function undoable(db: StaffDb, me: string, id: number, before?: number): Promise<number | undefined> {
  const edit = await lastEdit(db, "projects", id);
  return edit && edit.id !== before && edit.user_id === me ? edit.id : undefined;
}

/** Add a job (id null) or save changes to one. */
export async function saveJob(
  id: number | null,
  data: FormData,
  photos: PhotoRef[],
  cover: PhotoRef | null,
): Promise<SaveState & { id?: number }> {
  const { db, id: me } = await requireStaff();
  const [old, before]: [FullJob | null, number | undefined] =
    id === null ? [null, undefined] : await Promise.all([getJob(db, id), lastEdit(db, "projects", id).then((e) => e?.id)]);
  if (id !== null && (!old || old.deleted_at)) return { status: "error", message: "This job no longer exists." };

  const errors: Record<string, string> = {};
  checkLengths(data, errors);
  const title = text(data, "title");
  if (!title) errors.title = "Please enter a title.";
  const start_date = text(data, "start_date") || null;
  const end_date = text(data, "end_date") || null;
  if (start_date && !isDate(start_date)) errors.start_date = "Please enter a valid date.";
  if (end_date && !isDate(end_date)) errors.end_date = "Please enter a valid date.";
  else if (end_date && !start_date) errors.start_date = "Please enter a start date too.";
  else if (end_date && start_date && end_date < start_date) errors.end_date = "The end date is before the start date.";
  const year = start_date && !errors.start_date ? checkYear(start_date.slice(0, 4), errors) : checkYear(text(data, "year"), errors);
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
    title,
    client: text(data, "client") || null,
    location: text(data, "location") || null,
    year,
    types: data.getAll("types").filter(isJobType),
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
    const { data: added, error } = await db.from("projects").insert({ ...row, slug, path: `/project/${slug}/` }).select("id").single();
    if (error) return failed(error);
    savedId = added.id as number;
  } else {
    const { error } = await db.from("projects").update(row).eq("id", id);
    if (error) return failed(error);
  }
  refreshSite();
  return {
    status: "saved",
    id: savedId!,
    message: show_on_website ? "Saved. It's on the website." : "Saved as a draft.",
    undo: await undoable(db, me, savedId!, before),
  };
}

/** Fill in a job's missing details. Blank answers leave the job as it was. */
export async function fillDetails(id: number, data: FormData): Promise<SaveState> {
  const { db, id: me } = await requireStaff();
  const [job, before] = await Promise.all([getJob(db, id), lastEdit(db, "projects", id)]);
  if (!job || job.deleted_at) return { status: "error", message: "This job no longer exists." };

  const errors: Record<string, string> = {};
  checkLengths(data, errors);
  const answers: Partial<Job> = {
    client: text(data, "client") || null,
    location: text(data, "location") || null,
    year: checkYear(text(data, "year"), errors),
    types: data.getAll("types").filter(isJobType),
  };
  if (Object.keys(errors).length) return { status: "error", errors };
  const filled = DETAIL_FIELDS.filter((f) => (Array.isArray(answers[f]) ? answers[f].length : answers[f]));
  if (!filled.length) return { status: "error", message: "Nothing to save yet." };

  const patch = Object.fromEntries(filled.map((f) => [f, answers[f]]));
  const sections = job.wp_path ? {} : { sections: jobPage({ ...job, ...patch }, getPhotos(job.sections)) };
  const { error } = await db.from("projects").update({ ...patch, ...sections }).eq("id", id);
  if (error) return failed(error);
  refreshSite();
  return { status: "saved", message: `Saved ${job.title}.`, undo: await undoable(db, me, id, before?.id) };
}
