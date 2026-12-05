import "server-only";
import { isJobType, PLACE_PARTS, placeText, type FieldName, type Job, type Place } from "./job";
import { DURATIONS, SETTINGS, STRUCTURE_TYPES } from "./tags";

type Errors = Record<string, string>;

export const text = (data: FormData, key: string) => String(data.get(key) ?? "").trim();
const list = (data: FormData, key: string) => data.getAll(key).map((v) => String(v).trim()).filter(Boolean);
const only = (names: object) => (v: string) => Object.hasOwn(names, v);

/** A real date as sent by a date input (YYYY-MM-DD). */
export const isDate = (v: string) => /^\d{4}-\d\d-\d\d$/.test(v) && new Date(`${v}T00:00:00Z`).toJSON()?.slice(0, 10) === v;

export function readYear(v: string, errors: Errors): number | null {
  if (!v) return null;
  const year = Number(v);
  if (Number.isInteger(year) && year >= 1990 && year <= 2100) return year;
  errors.year = "Please enter a year like 2024.";
  return null;
}

function readPlaces(data: FormData, errors: Errors): Place[] {
  try {
    const rows = JSON.parse(text(data, "places") || "[]") as Record<string, unknown>[];
    return rows
      .slice(0, 20)
      .map((r) => Object.fromEntries(PLACE_PARTS.map((k) => [k, String(r[k] ?? "").trim().slice(0, 100)])) as Place)
      .filter((p) => placeText(p));
  } catch {
    errors.location = "Please check the location.";
    return [];
  }
}

function readSize(v: string, errors: Errors): number | null {
  if (!v) return null;
  const size = Number(v.replace(/\s*m$/i, ""));
  if (size > 0 && size < 10_000) return size;
  errors.size_m = "Please enter a number of metres, like 4.5.";
  return null;
}

/** What a form says for these fields, as job columns. A changed location also changes the text the website shows. */
export function readFields(data: FormData, fields: readonly FieldName[], errors: Errors, old?: Pick<Job, "places" | "location"> | null): Partial<Job> {
  const out: Partial<Job> = {};
  for (const field of fields) {
    switch (field) {
      case "client":
        out.client = list(data, "client").join("; ") || null;
        if (out.client && out.client.length > 200) errors.client = "Please keep this under 200 characters.";
        break;
      case "location": {
        const places = readPlaces(data, errors);
        const now = places.map(placeText).join("; ");
        if (now === (old?.places ?? []).map(placeText).join("; ")) break;
        out.places = places;
        out.location = now || null;
        break;
      }
      case "year":
        out.year = readYear(text(data, "year"), errors);
        break;
      case "types":
        out.types = data.getAll("types").filter(isJobType);
        break;
      case "structure_types":
        out.structure_types = list(data, field).filter(only(STRUCTURE_TYPES));
        break;
      case "settings":
        out.settings = list(data, field).filter(only(SETTINGS));
        break;
      case "duration":
        out.duration = list(data, field).filter(only(DURATIONS))[0] ?? null;
        break;
      case "size_m":
        out.size_m = readSize(text(data, field), errors);
        break;
      case "materials":
        out.materials = list(data, field).map((m) => m.toLowerCase().slice(0, 50)).slice(0, 30);
        break;
    }
  }
  return out;
}
