"use server";

import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { SITE } from "../content/site";
import { formsConfig, type FormsConfig } from "./config";
import { sendNotification } from "./notify";
import type { FormState } from "./state";
import { formValues, isSpam, validateContact, validateNewsletter, type Values } from "./validate";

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

async function save(cfg: FormsConfig, row: { form: "contact" | "newsletter"; email: string; name?: string; message?: string; fields: Values }) {
  const db = createClient(cfg.supabase.url, cfg.supabase.key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await db.from("form_submissions").insert({ ...row, page_path: await pagePath() });
  if (error) throw new Error(`form_submissions: ${error.message}`);
}

/** Email the team; a failed email is logged, not shown, because the submission is already saved. */
async function notify(cfg: FormsConfig, message: Parameters<typeof sendNotification>[1]) {
  try {
    await sendNotification(cfg.email, message);
  } catch (e) {
    console.error("Form notification email failed:", e);
  }
}

const oneLine = (s: string) => s.replace(/\s+/g, " ").slice(0, 100);

export async function submitContact(_prev: FormState, data: FormData): Promise<FormState> {
  const cfg = formsConfig();
  if (!cfg) return { status: "disabled" };
  // Bots get the same result as people, so they don't learn they were caught.
  if (isSpam(data)) redirect("/thank-you/");

  const values = formValues(data);
  const result = validateContact(values);
  if (!result.ok) return { status: "error", errors: result.errors, values };
  const { name, email, message, extra } = result.data;

  try {
    await save(cfg, { form: "contact", name, email, message, fields: values });
  } catch (e) {
    console.error("Contact form:", e);
    return { status: "error", message: FAILED, values };
  }
  await notify(cfg, {
    subject: `Website enquiry from ${oneLine(name)}`,
    replyTo: email,
    text: [
      `Name: ${name}`,
      `Email: ${email}`,
      ...Object.entries(extra).map(([k, v]) => `${k}: ${v}`),
      "",
      message,
      "",
      "Sent from the contact form on the website. Reply to this email to answer.",
    ].join("\n"),
  });
  redirect("/thank-you/");
}

export async function subscribeNewsletter(_prev: FormState, data: FormData): Promise<FormState> {
  const cfg = formsConfig();
  if (!cfg) return { status: "disabled" };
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
