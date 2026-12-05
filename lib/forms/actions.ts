"use server";

import { createClient } from "@supabase/supabase-js";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { SITE } from "../content/site";
import { formsConfig, type FormsConfig } from "./config";
import { fileProblem, MAX_FILES, MAX_FILES_PER_DAY, MAX_FILES_PER_VISITOR, safeName, type FileInfo } from "./files";
import { sendNotification } from "./notify";
import type { FormState } from "./state";
import { formValues, isSpam, validateEnquiry, validateNewsletter, type Values } from "./validate";

/** Private Storage bucket (supabase/migrations/20261203000008_enquiry_files.sql) */
const BUCKET = "enquiry-files";

const UPLOAD_FAILED = `Sorry, your files didn't upload. Please try again, or send without them and email them to ${SITE.email}.`;
const TOO_MANY = `Sorry, we can't take any more files from you today. Please send without them and email them to ${SITE.email}.`;
const FAILED = `Sorry, that didn't send. Please try again, or email us at ${SITE.email}.`;

/** The page the form was sent from, e.g. /contact-us/ */
async function pagePath(): Promise<string | null> {
  const ref = (await headers()).get("referer");
  if (!ref) return null;
  try {
    return new URL(ref).pathname.slice(0, 300);
  } catch {
    return null;
  }
}

const admin = (cfg: FormsConfig) =>
  createClient(cfg.supabase.url, cfg.supabase.key, { auth: { persistSession: false, autoRefreshToken: false } });

const storage = (cfg: FormsConfig) => admin(cfg).storage.from(BUCKET);

type Row = { form: "contact" | "newsletter"; email: string; name?: string; message?: string; fields: Values; files?: string[]; request_id?: string };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Saves a submission. "already" if one with the same request_id was saved before, when the connection dropped. */
async function save(cfg: FormsConfig, row: Row): Promise<"saved" | "already"> {
  const table = admin(cfg).from("form_submissions");
  const full = { ...row, page_path: await pagePath() };
  let { error } = await table.insert(full);
  // Before migration 20261205000008, there's no request_id to save. Saving the enquiry matters more.
  if (error?.code === "PGRST204" && row.request_id) {
    delete full.request_id;
    ({ error } = await table.insert(full));
  }
  if (error?.code === "23505" && error.message.includes("request_id")) return "already";
  if (error) throw new Error(`form_submissions: ${error.message}`);
  return "saved";
}

/** Email the team, if email is set up; a failed email is logged, not shown, because the submission is already saved. */
async function notify(cfg: FormsConfig, message: Parameters<typeof sendNotification>[1]) {
  if (!cfg.email) return;
  try {
    await sendNotification(cfg.email, message);
  } catch (e) {
    console.error("Form notification email failed:", e);
  }
}

const oneLine = (s: string) => s.replace(/\s+/g, " ").slice(0, 100);

/** Where prepareUploads puts a drawing: <uuid>/<file name> */
const FILE_PATH = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\/[A-Za-z0-9._-]{1,120}$/;

/** Who's asking, without keeping their IP address: a hash of it, keyed with the secret key. */
async function visitor(cfg: FormsConfig): Promise<string> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  return createHmac("sha256", cfg.supabase.key).update(ip).digest("hex").slice(0, 32);
}

/** Whether this visitor may upload `files` more files. Each link given out counts, sent or not. */
async function allowUploads(cfg: FormsConfig, files: number): Promise<boolean> {
  const { data, error } = await admin(cfg).rpc("allow_uploads", {
    visitor: await visitor(cfg),
    files,
    per_visitor: MAX_FILES_PER_VISITOR,
    per_day: MAX_FILES_PER_DAY,
  });
  if (!error) return data === true;
  // Before migration 20261205000009 there's nothing to count with. Enquiries matter more.
  if (error.code === "PGRST202") return true;
  throw new Error(`allow_uploads: ${error.message}`);
}

export type Uploads = { status: "ready"; links: { path: string; url: string }[] } | { status: "stop"; state: FormState };

/**
 * Step 1 of an enquiry with drawings: check the form, then give the browser a
 * one-time link per file. Files go straight to Storage because they're far over
 * the request size limits for Server Actions and Vercel.
 */
export async function prepareUploads(data: FormData, files: FileInfo[]): Promise<Uploads> {
  const stop = (state: FormState): Uploads => ({ status: "stop", state });
  const cfg = formsConfig();
  if (!cfg) return stop({ status: "disabled" });
  if (isSpam(data)) return stop({ status: "success" });

  const values = formValues(data);
  const result = validateEnquiry(values);
  if (!result.ok) return stop({ status: "error", errors: result.errors, values });
  const problem = files.length > MAX_FILES ? `Please attach up to ${MAX_FILES} files.` : files.map(fileProblem).find(Boolean);
  if (problem) return stop({ status: "error", errors: { files: problem }, values });
  try {
    if (!(await allowUploads(cfg, files.length))) return stop({ status: "error", errors: { files: TOO_MANY }, values });
  } catch (e) {
    console.error("Enquiry uploads:", e);
    return stop({ status: "error", errors: { files: UPLOAD_FAILED }, values });
  }

  const bucket = storage(cfg);
  const links = await Promise.all(
    files.map(async (f) => {
      const path = `${crypto.randomUUID()}/${safeName(f.name)}`;
      const { data: link, error } = await bucket.createSignedUploadUrl(path);
      if (error) console.error("Enquiry upload link:", error.message);
      return link && { path, url: link.signedUrl };
    }),
  );
  if (links.some((l) => !l)) return stop({ status: "error", errors: { files: UPLOAD_FAILED }, values });
  return { status: "ready", links: links.filter((l) => l !== null) };
}

/**
 * Step 2: save the enquiry with the paths of its uploaded drawings, and email the team if email is set up.
 * `request` is the browser's id for this enquiry, so sending it again after a dropped connection saves it once.
 */
export async function submitEnquiry(data: FormData, files: string[], request = ""): Promise<FormState> {
  const cfg = formsConfig();
  if (!cfg) return { status: "disabled" };
  // Bots get the same result as people, so they don't learn they were caught.
  if (isSpam(data)) return { status: "success" };

  const values = formValues(data);
  const result = validateEnquiry(values);
  if (!result.ok) return { status: "error", errors: result.errors, values };
  const { name, email, message, details, fields } = result.data;

  if (files.length > MAX_FILES || !files.every((f) => typeof f === "string" && FILE_PATH.test(f))) {
    return { status: "error", errors: { files: UPLOAD_FAILED }, values };
  }
  const found = await Promise.all(files.map(async (f) => !(await storage(cfg).info(f)).error));
  if (found.includes(false)) return { status: "error", errors: { files: UPLOAD_FAILED }, values };

  try {
    // `files` is left out when there are none, so enquiries without drawings don't depend on its migration.
    const row = { form: "contact" as const, name, email, message, fields, ...(files.length ? { files } : {}), ...(UUID.test(request) ? { request_id: request } : {}) };
    // The team were emailed the first time
    if ((await save(cfg, row)) === "already") return { status: "success" };
  } catch (e) {
    console.error("Enquiry form:", e);
    return { status: "error", message: FAILED, values };
  }
  await notify(cfg, {
    subject: `Website enquiry from ${oneLine(name)}`,
    replyTo: email,
    text: [
      `Name: ${name}`,
      `Email: ${email}`,
      ...details.map(([label, value]) => `${label}: ${value}`),
      "",
      message,
      "",
      ...(files.length ? [`Drawings (Supabase Storage, ${BUCKET} bucket):`, ...files, ""] : []),
      "Sent from the enquiry form on the website. Reply to this email to answer.",
    ].join("\n"),
  });
  return { status: "success" };
}

export async function subscribeNewsletter(_prev: FormState, data: FormData): Promise<FormState> {
  const cfg = formsConfig();
  if (!cfg?.email) return { status: "disabled" };
  if (isSpam(data)) return { status: "success" };

  const values = formValues(data);
  const result = validateNewsletter(values);
  if (!result.ok) return { status: "error", errors: result.errors, values };

  try {
    await save(cfg, { form: "newsletter", email: result.email, fields: values });
  } catch (e) {
    console.error("Newsletter form:", e);
    return { status: "error", message: FAILED, values };
  }
  await notify(cfg, {
    subject: `Newsletter sign-up: ${oneLine(result.email)}`,
    text: `${result.email} signed up for the newsletter on the website.\n\nSign-ups are saved in Supabase (form_submissions, form = newsletter).`,
  });
  return { status: "success" };
}
