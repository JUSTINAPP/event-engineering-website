import "server-only";
import type { Img, Section } from "../content/types";
import { escapeHtml, slugify } from "../format";
import type { StaffDb } from "./auth";
import type { FieldOptions, Job, Place } from "./job";
import { searchJobs } from "./search";
import { facetsOf } from "./search-types";
import type { ScaleLimits } from "./tags";

const JOB =
  "id, slug, path, title, client, location, places, year, types, structure_types, settings, duration, size_m, materials, checked, start_date, end_date, show_on_website, featured_image, published_at";

/** wp_path is only set on jobs imported from WordPress, which keep their own page layout. */
export type FullJob = Job & { sections: Section[]; wp_path: string | null; updated_at: string; deleted_at: string | null };

export async function listJobs(db: StaffDb): Promise<Job[]> {
  const { data, error } = await db.from("projects").select(JOB).is("deleted_at", null).order("published_at", { ascending: false });
  if (error) throw new Error(`projects: ${error.message}`);
  return data as unknown as Job[];
}

export async function getJob(db: StaffDb, id: number): Promise<FullJob | null> {
  const { data, error } = await db.from("projects").select(`${JOB}, sections, wp_path, updated_at, deleted_at`).eq("id", id).maybeSingle();
  if (error) throw new Error(`projects: ${error.message}`);
  return data as unknown as FullJob | null;
}

/** Clients, locations and materials other jobs use, to pick from. */
export async function fieldOptions(db: StaffDb): Promise<FieldOptions> {
  const [all, places, scale] = await Promise.all([
    searchJobs(db, { q: "", filters: [], sort: "title" }, 0),
    db.from("locations").select("venue, suburb, state, country").order("venue").order("suburb"),
    db.from("scale_limits").select("small_under, large_over").single(),
  ]);
  const error = places.error ?? scale.error;
  if (error) throw new Error(`Job options: ${error.message}`);
  const used = (key: string) => facetsOf(all.counts, key).map((f) => f.value);
  return { clients: used("client"), materials: used("material"), places: places.data as Place[], scale: scale.data as ScaleLimits };
}

/** A slug for a new job that no other job has. */
export async function newSlug(db: StaffDb, title: string): Promise<string> {
  const base = slugify(title).slice(0, 80).replace(/-$/, "") || "job";
  const { data, error } = await db.from("projects").select("slug").like("slug", `${base}%`);
  if (error) throw new Error(`projects: ${error.message}`);
  const taken = new Set(data.map((r) => r.slug));
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/** The public page of a job logged in /admin: title over the cover, then the details and photos. */
export function jobPage(job: Pick<Job, "title" | "client" | "location" | "year" | "featured_image">, photos: Img[]): Section[] {
  const details = Object.entries({ Client: job.client, Location: job.location, Year: job.year })
    .filter(([, v]) => v)
    .map(([label, v]) => `<p><strong>${label}:</strong> ${escapeHtml(String(v))}</p>`)
    .join("");
  const cover = job.featured_image;
  return [
    {
      background: cover ? { image: cover, gradient: "linear-gradient(rgba(0,0,0,0.35),rgba(0,0,0,0.35))" } : { color: "#333" },
      rows: [
        {
          padding: { top: 120, bottom: 120 },
          columns: [{ width: 1, blocks: [{ type: "html", html: `<h1>${escapeHtml(job.title)}</h1>`, dark: true, align: "center" }] }],
        },
      ],
    },
    {
      rows: [
        ...(details ? [{ columns: [{ width: 1, blocks: [{ type: "html" as const, html: details, align: "center" as const }] }] }] : []),
        ...(photos.length ? [{ columns: [{ width: 1, blocks: [{ type: "gallery" as const, images: photos }] }] }] : []),
      ],
    },
  ];
}
