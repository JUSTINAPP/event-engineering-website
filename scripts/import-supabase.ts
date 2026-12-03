/**
 * Load the WordPress export (data/wordpress-export/) into Supabase.
 *
 *   npm run db:import -- --dry-run   # convert and count, write nothing
 *   npm run db:import                # upsert everything
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY, and the tables from
 * supabase/migrations/. Content goes through the same conversion as
 * `npm run content` (scripts/content/build.ts), so Supabase holds exactly what
 * the JSON fallback holds.
 *
 * Safe to re-run: rows are upserted by WordPress id (redirects by source), and
 * each imported project's and post's category/tag links are replaced. Rows
 * added in Supabase that aren't in the export are left alone; but re-running
 * overwrites edits made in Supabase to imported rows.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { SERVICE_SLUGS, TEAM_SLUGS } from "../lib/content/config";
import type { Page, Post, Project, Term } from "../lib/content/types";
import { redirects } from "../lib/redirects";
import { approvedAltText } from "./content/alt-text";
import { plainText } from "./content/clean-html";
import { mediaKey } from "./content/media";
import { buildContent } from "./content/build";
import { adminClient, upsert } from "./supabase-admin";

const dryRun = process.argv.includes("--dry-run");

type WpMediaFull = {
  id: number;
  date: string;
  source_url: string;
  mime_type: string;
  alt_text?: string;
  title?: { rendered: string };
  caption?: { rendered: string };
  media_details?: {
    width?: number;
    height?: number;
    filesize?: number;
    sizes?: Record<string, { source_url?: string; width?: number; height?: number }>;
  };
  filesize?: number;
};

const content = buildContent();
const approvedAlt = approvedAltText();
const wpMedia: WpMediaFull[] = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "../data/wordpress-export/media.json"), "utf8"),
);

// ---------------------------------------------------------------- rows

const media = wpMedia.map((m) => ({
  id: m.id,
  url: m.source_url,
  file_name: decodeURIComponent(m.source_url.split("/").pop() ?? ""),
  title: plainText(m.title?.rendered ?? ""),
  alt: (m.alt_text ?? "").trim() || approvedAlt.get(mediaKey(m.source_url)) || "",
  caption: plainText(m.caption?.rendered ?? ""),
  mime_type: m.mime_type,
  width: m.media_details?.width ?? null,
  height: m.media_details?.height ?? null,
  filesize: m.filesize ?? m.media_details?.filesize ?? null,
  sizes: Object.fromEntries(
    Object.entries(m.media_details?.sizes ?? {})
      .filter(([, s]) => s.source_url)
      .map(([name, s]) => [name, { url: s.source_url, width: s.width, height: s.height }]),
  ),
  uploaded_at: m.date,
}));

const termRow = (t: Term) => ({
  id: t.id,
  slug: t.slug,
  name: t.name,
  description: t.description,
  path: t.path,
  seo: t.seo ?? {},
});
const categories = [
  ...content.taxonomies.projectCategories.map((t, i) => ({ ...termRow(t), kind: "project", sort_order: i })),
  ...content.taxonomies.newsCategories.map((t, i) => ({ ...termRow(t), kind: "news", sort_order: i })),
];
const tags = content.taxonomies.projectTags.map(termRow);

const common = (x: Page | Project | Post) => ({
  id: x.id,
  slug: x.slug,
  path: x.path,
  wp_path: x.wpPath,
  excerpt: x.excerpt,
  featured_image: x.featuredImage ?? null,
  seo: x.seo,
  sections: x.sections,
  published: true,
  published_at: x.date,
  modified_at: x.modified,
});

// Parents first, so parent_id always points at an existing row.
const depth = (p: Page): number => (p.parentId ? 1 + depth(content.pages.find((x) => x.id === p.parentId)!) : 0);
const pages = content.pages
  .filter((p) => p.kind !== "team")
  .sort((a, b) => depth(a) - depth(b))
  .map((p) => ({
    ...common(p),
    title: p.title,
    kind: p.kind,
    parent_id: p.parentId ?? null,
    sort_order: p.kind === "service" ? (SERVICE_SLUGS as readonly string[]).indexOf(p.slug) : 0,
  }));
const team = content.pages
  .filter((p) => p.kind === "team")
  .map((p) => ({ ...common(p), name: p.title, sort_order: (TEAM_SLUGS as readonly string[]).indexOf(p.slug) }));

const projectCatId = new Map(content.taxonomies.projectCategories.map((t) => [t.slug, t.id]));
const newsCatId = new Map(content.taxonomies.newsCategories.map((t) => [t.slug, t.id]));
const tagId = new Map(content.taxonomies.projectTags.map((t) => [t.slug, t.id]));

const links = <K extends string>(ownerKey: K, ownerId: number, termKey: string, slugs: string[], ids: Map<string, number>) =>
  slugs.flatMap((s, position) => (ids.has(s) ? [{ [ownerKey]: ownerId, [termKey]: ids.get(s)!, position }] : []));

const projects = content.projects.map((p) => ({ ...common(p), title: p.title }));
const projectCategories = content.projects.flatMap((p) => links("project_id", p.id, "category_id", p.categories, projectCatId));
const projectTags = content.projects.flatMap((p) => links("project_id", p.id, "tag_id", p.tags, tagId));
const news = content.posts.map((p) => ({ ...common(p), title: p.title }));
const newsCategories = content.posts.flatMap((p) => links("news_id", p.id, "category_id", p.categories, newsCatId));

const redirectRows = redirects.map((r) => ({ source: r.source, destination: r.destination, permanent: r.permanent }));

// ---------------------------------------------------------------- write

const counts = {
  media: media.length,
  categories: categories.length,
  tags: tags.length,
  pages: pages.length,
  team: team.length,
  projects: projects.length,
  project_categories: projectCategories.length,
  project_tags: projectTags.length,
  news: news.length,
  news_categories: newsCategories.length,
  redirects: redirectRows.length,
};

async function main() {
  if (dryRun) {
    console.log("Dry run, nothing written. Rows per table:", counts);
    return;
  }
  const db = adminClient();
  const step = async (label: string, fn: () => Promise<void>) => {
    process.stdout.write(`  ${label}… `);
    await fn();
    console.log("ok");
  };
  /** Replace the term links of the given owners. */
  const replaceLinks = async (table: string, ownerKey: string, ownerIds: number[], rows: object[]) => {
    const del = await db.from(table).delete().in(ownerKey, ownerIds);
    if (del.error) throw new Error(`${table}: ${del.error.message}`);
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await db.from(table).insert(rows.slice(i, i + 500));
      if (error) throw new Error(`${table}: ${error.message}`);
    }
  };

  console.log("Importing into Supabase:");
  await step(`media (${media.length})`, () => upsert(db, "media", media, "id", 500));
  await step(`categories (${categories.length})`, () => upsert(db, "categories", categories));
  await step(`tags (${tags.length})`, () => upsert(db, "tags", tags));
  await step(`pages (${pages.length})`, () => upsert(db, "pages", pages, "id", 10));
  await step(`team (${team.length})`, () => upsert(db, "team", team, "id", 10));
  await step(`projects (${projects.length})`, async () => {
    // New projects go on the website; ones already there keep their "show on website" setting.
    const { data, error } = await db.from("projects").select("id");
    if (error) throw new Error(`projects: ${error.message}`);
    const existing = new Set(data.map((r) => r.id));
    const added = projects.filter((p) => !existing.has(p.id)).map((p) => ({ ...p, show_on_website: true }));
    await upsert(db, "projects", added, "id", 10);
    await upsert(db, "projects", projects.filter((p) => existing.has(p.id)), "id", 10);
  });
  await step(`project categories (${projectCategories.length})`, () =>
    replaceLinks("project_categories", "project_id", projects.map((p) => p.id), projectCategories),
  );
  await step(`project tags (${projectTags.length})`, () =>
    replaceLinks("project_tags", "project_id", projects.map((p) => p.id), projectTags),
  );
  await step(`news (${news.length})`, () => upsert(db, "news", news, "id", 10));
  await step(`news categories (${newsCategories.length})`, () =>
    replaceLinks("news_categories", "news_id", news.map((p) => p.id), newsCategories),
  );
  await step(`redirects (${redirectRows.length})`, () => upsert(db, "redirects", redirectRows, "source"));
  console.log("Done.");
}

main().catch((e) => {
  console.error("\n" + (e instanceof Error ? e.message : e));
  process.exit(1);
});
