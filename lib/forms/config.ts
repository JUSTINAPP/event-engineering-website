import "server-only";
import { supabaseSecretConfig } from "../supabase/config";

export type FormsConfig = {
  supabase: { url: string; key: string };
  /** null until Resend is set up: submissions are saved but nobody is emailed. */
  email: { apiKey: string; from: string; to: string[] } | null;
};

/** Supabase (to save submissions) and, when set, Resend (to email the team). See .env.example. */
export function formsConfig(): FormsConfig | null {
  const supabase = supabaseSecretConfig();
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.FORMS_EMAIL_FROM;
  const to = (process.env.FORMS_EMAIL_TO ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!supabase) return null;
  return { supabase, email: apiKey && from && to.length ? { apiKey, from, to } : null };
}

/** The enquiry form only needs Supabase. */
export const enquiriesEnabled = () => formsConfig() !== null;
/** Newsletter sign-ups wait for email. */
export const newsletterEnabled = () => !!formsConfig()?.email;
