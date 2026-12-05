/** Server-side validation for the enquiry and newsletter forms (the browser's checks are only a convenience). */
import { JOB_TYPE_NAMES } from "../content/job-types";

/** Hidden field that people never see or fill in; bots that fill every field give themselves away. */
export const HONEYPOT = "company_website";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export type Values = Record<string, string>;
export type Errors = Record<string, string>;

/** Form fields as trimmed strings, without Next's internal $ACTION_ fields or the honeypot. */
export function formValues(data: FormData): Values {
  const out: Values = {};
  for (const [k, v] of data.entries()) {
    if (k.startsWith("$ACTION") || k === HONEYPOT || typeof v !== "string") continue;
    out[k] = v.trim();
  }
  return out;
}

export const isSpam = (data: FormData) => {
  const trap = data.get(HONEYPOT);
  return typeof trap === "string" && trap.trim() !== "";
};

function checkEmail(v: string | undefined, errors: Errors) {
  if (!v) errors.email = "Please enter your email address.";
  else if (v.length > 254 || !EMAIL.test(v)) errors.email = "Please enter a valid email address.";
}

function checkLength(values: Values, key: string, max: number, required: string | null, errors: Errors) {
  const v = values[key];
  if (!v) {
    if (required) errors[key] = required;
  } else if (v.length > max) {
    errors[key] = `Please keep this under ${max.toLocaleString("en-AU")} characters.`;
  }
}

/** Enquiry fields besides name, email and message, with their labels for the notification email. */
export const DETAILS = {
  phone: "Phone",
  company: "Company",
  project_type: "Project type",
  location: "Location",
  start_date: "Start date",
  end_date: "End date",
} as const;

/** A real date as sent by a date input (YYYY-MM-DD). Typing only part of a year gives one like 0202. */
export const isDate = (v: string) => /^\d{4}-\d\d-\d\d$/.test(v) && v > "1990" && v < "2101" && new Date(`${v}T00:00:00Z`).toJSON()?.slice(0, 10) === v;

/** Project types offered in the form; "other" covers anything else. */
export const PROJECT_TYPES: Record<string, string> = { ...JOB_TYPE_NAMES, other: "Other / not sure" };

export type Enquiry = { name: string; email: string; message: string; details: [label: string, value: string][]; fields: Values };

export function validateEnquiry(values: Values): { ok: true; data: Enquiry } | { ok: false; errors: Errors } {
  const errors: Errors = {};
  checkLength(values, "name", 200, "Please enter your name.", errors);
  checkEmail(values.email, errors);
  checkLength(values, "phone", 50, null, errors);
  checkLength(values, "company", 200, null, errors);
  checkLength(values, "location", 200, null, errors);
  checkLength(values, "message", 5000, "Please describe your project.", errors);
  if (values.project_type && !Object.hasOwn(PROJECT_TYPES, values.project_type)) errors.project_type = "Please choose from the list.";
  for (const key of ["start_date", "end_date"]) {
    if (values[key] && !isDate(values[key])) errors[key] = "Please enter a valid date.";
  }
  if (!errors.start_date && !errors.end_date && values.start_date && values.end_date && values.end_date < values.start_date) {
    errors.end_date = "The end date is before the start date.";
  }
  if (Object.keys(errors).length) return { ok: false, errors };

  const { name, email, message } = values as { name: string; email: string; message: string };
  const keys = (Object.keys(DETAILS) as (keyof typeof DETAILS)[]).filter((k) => values[k]);
  return {
    ok: true,
    data: {
      name,
      email,
      message,
      details: keys.map((k) => [DETAILS[k], k === "project_type" ? PROJECT_TYPES[values[k]] : values[k]]),
      fields: { name, email, message, ...Object.fromEntries(keys.map((k) => [k, values[k]])) },
    },
  };
}

export function validateNewsletter(values: Values): { ok: true; email: string } | { ok: false; errors: Errors } {
  const errors: Errors = {};
  checkEmail(values.email, errors);
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, email: values.email! };
}
