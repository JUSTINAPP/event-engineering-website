/** Enquiry details and checks shared by the /admin screens (browser) and the server. */
import { cut } from "../format";
import { STATES, type Place } from "./job";

export const STAGES = { new: "New", contacted: "Contacted", quoted: "Quoted", won: "Won", lost: "Lost" };
export type Stage = keyof typeof STAGES;
export const STAGE_KEYS = Object.keys(STAGES) as Stage[];
export const isStage = (v: unknown): v is Stage => typeof v === "string" && Object.hasOwn(STAGES, v);

/** Suggested, but staff can type their own. */
export const LOST_REASONS = ["Price", "Timing", "Went with someone else", "Project cancelled", "No reply", "Not our kind of work"];

export type Enquiry = {
  id: string;
  name: string | null;
  email: string;
  created_at: string;
  stage: Stage;
  lost_reason: string | null;
  assigned_to: string | null;
  /** YYYY-MM-DD */
  follow_up_on: string | null;
  client: string | null;
  project_id: number | null;
  /** Set by staff. Use eventDate(), which falls back to the customer's date. */
  event_on: string | null;
  start_date: string | null;
  /** Dollars, without GST */
  quote_value: number | null;
  phone: string | null;
  company: string | null;
  type: string | null;
  /** The start of the message */
  preview: string | null;
  /** The last change, note or file */
  active_at: string;
};

/** What staff can change. */
export type EnquiryPatch = Partial<Pick<Enquiry, "stage" | "lost_reason" | "assigned_to" | "follow_up_on" | "client" | "event_on" | "quote_value">>;

export type Person = { user_id: string; name: string };

export const enquiryName = (e: Pick<Enquiry, "name" | "email">) => e.name || e.email;

/** Today's date in Sydney, YYYY-MM-DD */
export const sydneyDate = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });

/** "2026-12-08" -> "8 Dec". A time gives its date in Sydney. */
export const shortDate = (date: string) => new Date(`${date.includes("T") ? sydneyDate(new Date(date)) : date}T00:00:00Z`).toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "UTC" });

export const money = (n: number) => n.toLocaleString("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 });

// ---------------------------------------------------------------- what needs doing

/** When to nudge. Change them here. */
export const REPLY_HOURS = 24;
export const QUIET_DAYS = 7;
export const EVENT_SOON_DAYS = 14;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const isOpen = (e: Pick<Enquiry, "stage">) => e.stage !== "won" && e.stage !== "lost";
export const daysUntil = (date: string, today: string) => Math.round((Date.parse(date) - Date.parse(today)) / DAY);
const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/** The date `n` days on, or the Monday after if that's a weekend. */
export function workday(today: string, n: number): string {
  const d = new Date(Date.parse(today) + n * DAY);
  const weekend = { 6: 2, 0: 1 }[d.getUTCDay()] ?? 0;
  return new Date(d.getTime() + weekend * DAY).toISOString().slice(0, 10);
}

export const eventDate = (e: Pick<Enquiry, "event_on" | "start_date">) => e.event_on ?? (/^\d{4}-\d\d-\d\d$/.test(e.start_date ?? "") ? e.start_date : null);

/** "Event in 12 days", and whether that's close enough to flag. */
export function eventIn(e: Enquiry, today: string): { text: string; soon: boolean } | null {
  const date = eventDate(e);
  if (!date) return null;
  const n = daysUntil(date, today);
  const text = n === 0 ? "Event today" : n === 1 ? "Event tomorrow" : n > 0 ? `Event in ${days(n)}` : `Event was ${days(-n)} ago`;
  return { text, soon: isOpen(e) && n >= 0 && n <= EVENT_SOON_DAYS };
}

/** How long a new enquiry has waited for a reply, and whether that's too long. */
export function waiting(e: Enquiry, now: number): { text: string; late: boolean } | null {
  if (e.stage !== "new") return null;
  const ms = now - Date.parse(e.created_at);
  return { text: ms < HOUR ? "Just arrived" : ms < DAY ? `Waiting ${Math.floor(ms / HOUR)} hr` : `Waiting ${days(Math.floor(ms / DAY))}`, late: ms >= REPLY_HOURS * HOUR };
}

/** What My day shows. Anything with a follow-up date in the future can wait until then. */
export function dayGroups(enquiries: Enquiry[], now: number): Record<string, Enquiry[]> {
  const today = sydneyDate(new Date(now));
  const due = enquiries.filter((e) => e.follow_up_on && e.follow_up_on <= today).sort((a, b) => a.follow_up_on!.localeCompare(b.follow_up_on!));
  const rest = enquiries.filter((e) => !due.includes(e)).sort((a, b) => a.created_at.localeCompare(b.created_at));
  return {
    Overdue: due.filter((e) => e.follow_up_on! < today),
    "Due today": due.filter((e) => e.follow_up_on === today),
    "New enquiries": rest.filter((e) => e.stage === "new"),
    "Gone quiet": rest.filter((e) => isOpen(e) && e.stage !== "new" && !e.follow_up_on && now - Date.parse(e.active_at) >= QUIET_DAYS * DAY),
  };
}

/** The enquiries this person should look after: theirs, and ones nobody has taken. */
export const mine = (enquiries: Enquiry[], me: string) => enquiries.filter((e) => !e.assigned_to || e.assigned_to === me);

// ---------------------------------------------------------------- replies

/** Fill in a reply template. {jobs} stays until some are ticked. */
export function fillTemplate(body: string, e: Pick<Enquiry, "name" | "company" | "client">, type: string | null, me: string): string {
  const values: Record<string, string> = { name: e.name?.trim().split(/\s+/)[0] || "there", company: e.client ?? e.company ?? "your company", type: type?.toLowerCase() ?? "", me };
  return body.replace(/\{(name|company|type|me)\}/g, (_, key: string) => values[key]).replace(/ {2,}/g, " ");
}

/** The reply as it's copied. If no jobs were ticked, the paragraph about them goes. */
export const finishReply = (text: string) =>
  text
    .split(/\n{2,}/)
    .filter((p) => !p.includes("{jobs}"))
    .join("\n\n")
    .trim();

// ---------------------------------------------------------------- same contact

type Contact = Pick<Enquiry, "email" | "phone" | "company">;

/** "+61 400 000 000" and "0400 000 000" are the same. Too short to be a whole number: ignored. */
function phoneKey(phone: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "").replace(/^(?:61|0)/, "");
  return digits.length >= 8 ? digits : "";
}

const contactKeys = (c: Contact) =>
  Object.entries({ email: c.email.trim().toLowerCase(), phone: phoneKey(c.phone), company: (c.company ?? "").trim().toLowerCase() }).filter(([, v]) => v);

/** How two enquiries are from the same contact, e.g. ["email", "company"]. */
export function sameContact(a: Contact, b: Contact): string[] {
  const other = Object.fromEntries(contactKeys(b));
  return contactKeys(a).flatMap(([key, value]) => (other[key] === value ? [key] : []));
}

/** The ids of enquiries whose contact has sent more than one. */
export function repeatContacts(all: (Contact & { id: string })[]): string[] {
  const keys = (e: Contact) => contactKeys(e).map((k) => k.join(":"));
  const counts = new Map<string, number>();
  for (const k of all.flatMap(keys)) counts.set(k, (counts.get(k) ?? 0) + 1);
  return all.filter((e) => keys(e).some((k) => counts.get(k)! > 1)).map((e) => e.id);
}

// ---------------------------------------------------------------- location

/** The location someone typed, in parts for a job: "Carriageworks, Eveleigh NSW". Staff can correct it on the job. */
export function toPlace(text: string): Place {
  const place: Place = { venue: "", suburb: "", state: "", country: "" };
  const state = new RegExp(`[\\s,]+(${STATES.join("|")})(?:\\s+\\d{4})?$`, "i").exec(text.trim());
  if (state) place.state = state[1].toUpperCase();
  const parts = text
    .trim()
    .slice(0, state?.index)
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  place.suburb = cut(parts.pop() ?? "", 100);
  place.venue = cut(parts.join(", "), 100);
  return place;
}
