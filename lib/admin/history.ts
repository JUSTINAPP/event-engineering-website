/** Puts the changes in audit_log into plain English. */
import { JOB_TYPE_NAMES, type JobType } from "../content/job-types";
import type { Section } from "../content/types";
import { money, STAGES, type Stage } from "./enquiry";
import { placeText, type Place } from "./job";
import { TAG_LABELS } from "./tags";
import { getPhotos } from "./photos";

type Row = Record<string, unknown>;

export type Change = {
  id: number;
  at: string;
  table_name: string;
  row_id: string;
  action: "start" | "add" | "change" | "bin" | "restore" | "delete";
  user_name: string | null;
  before: Row | null;
  after: Row | null;
};

const NAMES: Record<string, string> = { types: "Type", alt: "Alt text", featured_image: "Cover photo", sections: "Page", places: "Location details", stage: "Status", assigned_to: "Handled by", follow_up_on: "Follow-up", event_on: "Event date", quote_value: "Quote", ...TAG_LABELS };

/** Not worth mentioning: they change by themselves. */
const IGNORED = ["id", "created_at", "updated_at", "modified_at", "deleted_at", "checked", "request_id"];

const fieldName = (key: string) => NAMES[key] ?? (key[0].toUpperCase() + key.slice(1)).replaceAll("_", " ");

/** Staff names by user id */
type People = Record<string, string>;

function inWords(key: string, value: unknown, people: People): string {
  if (value === null || value === undefined) return "";
  if (key === "stage") return STAGES[value as Stage] ?? String(value);
  if (key === "quote_value") return money(Number(value));
  if (key === "assigned_to") return people[String(value)] ?? "someone who has left";
  if (key === "places") return (value as Place[]).map(placeText).join("; ");
  if (Array.isArray(value)) return value.map((v) => (key === "types" ? (JOB_TYPE_NAMES[v as JobType] ?? v) : v)).join(", ");
  if (/^\d{4}-\d\d-\d\d$/.test(String(value))) {
    return new Date(`${value}T00:00:00Z`).toLocaleDateString("en-AU", { dateStyle: "medium", timeZone: "UTC" });
  }
  return String(value);
}

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

function photoChanges(before: Section[], after: Section[]): string[] {
  const [old, now] = [before, after].map((s) => getPhotos(s ?? []).map((i) => i.src));
  const added = now.filter((s) => !old.includes(s)).length;
  const removed = old.filter((s) => !now.includes(s)).length;
  if (added || removed) return [added && `added ${plural(added, "photo")}`, removed && `removed ${plural(removed, "photo")}`].filter((x) => !!x) as string[];
  return old.join() === now.join() ? [] : ["reordered the photos"];
}

/** What's different between two versions, e.g. ["changed Location from Sydney to Melbourne"]. */
export function differences(before: Row, after: Row, people: People = {}): string[] {
  const out: string[] = [];
  let other = false;
  for (const key of Object.keys({ ...before, ...after })) {
    const [a, b] = [before[key] ?? null, after[key] ?? null];
    if (IGNORED.includes(key) || JSON.stringify(a) === JSON.stringify(b)) continue;
    if (key === "sections") {
      const photos = photoChanges(a as Section[], b as Section[]);
      out.push(...photos);
      // The page text of jobs logged in /admin is made from their details, so it changes with them
      other ||= !photos.length;
    } else if (key === "assigned_to") out.push(b ? `assigned it to ${inWords(key, b, people)}` : "unassigned it");
    else if (key === "stage") out.push(`moved it from ${inWords(key, a, people) || "New"} to ${inWords(key, b, people)}`);
    else if (key === "project_id") out.push(b ? "made it a job" : "unlinked its job");
    else if (key === "follow_up_on" && !b) out.push(`finished the follow-up due ${inWords(key, a, people)}`);
    else if (key === "show_on_website") out.push(b ? "put it on the website" : "took it off the website");
    else if (key === "featured_image") {
      if ((a as { src?: string } | null)?.src !== (b as { src?: string } | null)?.src) out.push("changed the cover photo");
      else other = true;
    } else if ([a, b].some((v) => v && typeof v === "object" && !Array.isArray(v))) out.push(`changed ${fieldName(key)}`);
    else {
      const [from, to] = [inWords(key, a, people), inWords(key, b, people)];
      out.push(from ? `changed ${fieldName(key)} from ${from} to ${to || "blank"}` : `set ${fieldName(key)} to ${to}`);
    }
  }
  return out.length || !other ? out : ["changed the page"];
}

const WILL: Record<string, string> = { assigned: "assign", unassigned: "unassign", moved: "move", finished: "clear", made: "make", unlinked: "unlink", changed: "change", took: "take", added: "add", removed: "remove", reordered: "reorder" };

/** What restoring a version would do, e.g. ["change Location from Melbourne to Sydney"]. */
export function willChange(now: Row, version: Row, people?: People): string[] {
  // Columns added since that version stay as they are
  const same = Object.fromEntries(Object.entries(now).filter(([key]) => key in version));
  return differences(same, version, people).map((d) => d.replace(/^\w+/, (verb) => WILL[verb] ?? verb));
}

/** "Cooper changed Location from Sydney to Melbourne" */
export function describe(c: Change, people: People = {}): string {
  const who = c.user_name ?? "The system";
  const list = (parts: string[]) => new Intl.ListFormat("en-AU").format(parts);
  const changed = c.before && c.after ? differences(c.before, c.after, people) : [];
  switch (c.action) {
    case "start":
      return "The history starts here";
    case "add":
      return !c.user_name && c.table_name === "form_submissions" ? "Sent from the website" : `${who} added it`;
    case "bin":
      return `${who} put it in the bin`;
    case "restore":
      return `${who} took it out of the bin${changed.length ? ` and ${list(changed)}` : ""}`;
    case "delete":
      return "Deleted for good";
    case "change":
      return `${who} ${list(changed.length ? changed : ["saved it"])}`;
  }
}
