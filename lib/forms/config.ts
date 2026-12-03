import "server-only";
import { supabaseSecretConfig } from "../supabase/config";

export type FormsConfig = {
  supabase: { url: string; key: string };
  email: { apiKey: string; from: string; to: string[] };
};

/**
 * Everything the forms need: Supabase (to save submissions) and Resend (to send
 * the notification email). The forms stay disabled until all of it is set
 * (see .env.example).
 */
export function formsConfig(): FormsConfig | null {
  const supabase = supabaseSecretConfig();
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.FORMS_EMAIL_FROM;
  const to = (process.env.FORMS_EMAIL_TO ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!supabase || !apiKey || !from || !to.length) return null;
  return { supabase, email: { apiKey, from, to } };
}

export const formsEnabled = () => formsConfig() !== null;
