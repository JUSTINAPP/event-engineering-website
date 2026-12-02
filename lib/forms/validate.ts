/** Server-side validation for the contact and newsletter forms (the browser's checks are only a convenience). */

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

export type Contact = { name: string; email: string; message: string; extra: Values };

export function validateContact(values: Values): { ok: true; data: Contact } | { ok: false; errors: Errors } {
  const errors: Errors = {};
  checkLength(values, "name", 200, "Please enter your name.", errors);
  checkEmail(values.email, errors);
  checkLength(values, "message", 5000, "Please enter a message.", errors);
  const { name, email, message, ...rest } = values;
  // Any other fields a form adds later: keep them, within reason.
  const extra = Object.fromEntries(Object.entries(rest).slice(0, 20).map(([k, v]) => [k.slice(0, 50), v.slice(0, 1000)]));
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { name: name!, email: email!, message: message!, extra } };
}

export function validateNewsletter(values: Values): { ok: true; email: string } | { ok: false; errors: Errors } {
  const errors: Errors = {};
  checkEmail(values.email, errors);
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, email: values.email! };
}

/** Canonical field name for a form label, so the server knows which field is which. */
export function fieldName(label: string): string {
  if (/e-?mail/i.test(label)) return "email";
  if (/message|enquiry|comment/i.test(label)) return "message";
  if (/name/i.test(label)) return "name";
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}
