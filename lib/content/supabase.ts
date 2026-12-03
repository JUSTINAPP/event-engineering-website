/**
 * Content from Supabase (tables in supabase/migrations/20261203000001_content.sql),
 * read with the publishable key, so row-level security only returns published rows.
 * Maps rows back to the same types as the JSON source.
 */
import { createClient, type PostgrestError } from "@supabase/supabase-js";
import type { JobType } from "./job-types";
import type { ContentSource, SitemapEntry } from "./source";
import type { Img, Page, PageLink, Post, Project, ProjectSummary, Section, Seo, Summary, Taxonomies, Term } from "./types";

type Join<K extends string> = { position: number } & Record<K, { slug: string } | null>;
type ItemRow = {
  id: number;
  slug: string;
  path: string;
  title: string;
  excerpt: string;
  featured_image: Img | null;
  published_at: string;
};
type FullRow = ItemRow & { wp_path: string | null; modified_at: string; seo: Seo; sections: Section[] };
type PageRow = FullRow & { kind: "page" | "service"; parent_id: number | null };
type ProjectRow = FullRow & { project_categories: Join<"categories">[]; project_tags: Join<"tags">[] };
type JobRow = { client: string | null; location: string | null; types: JobType[] };
type NewsRow = FullRow & { news_categories: Join<"categories">[] };
type TermRow = { id: number; slug: string; name: string; description: string; path: string; seo: Seo };

const ITEM = "id, slug, path, title, excerpt, featured_image, published_at";
const FULL = `${ITEM}, wp_path, modified_at, seo, sections`;
// team.name is read as `title`, so team rows map like pages
const TEAM_FULL = FULL.replace("title", "title:name");
const LINK = "id, slug, path, title, excerpt, featured_image";
const PROJECT_TERMS = "project_categories(position, categories(slug)), project_tags(position, tags(slug))";
const NEWS_TERMS = "news_categories(position, categories(slug))";

/** Throw on a query error; otherwise return the rows as T (rows are untyped without generated types). */
function check<T>({ data, error }: { data: unknown; error: PostgrestError | null }): T {
  if (error) throw new Error(`Supabase: ${error.message}`);
  return data as T;
}

const slugs = <K extends string>(rows: Join<K>[], key: K) =>
  [...rows].sort((a, b) => a.position - b.position).flatMap((r) => (r[key] ? [r[key]!.slug] : []));

const img = (i: Img | null) => i ?? undefined;

function base(r: FullRow) {
  return {
    id: r.id,
    slug: r.slug,
    path: r.path,
    wpPath: r.wp_path ?? r.path,
    title: r.title,
    date: r.published_at,
    modified: r.modified_at,
    featuredImage: img(r.featured_image),
    seo: r.seo,
    sections: r.sections,
    excerpt: r.excerpt,
  };
}

const toLink = (r: Omit<ItemRow, "published_at">): PageLink => ({
  id: r.id,
  slug: r.slug,
  path: r.path,
  title: r.title,
  excerpt: r.excerpt,
  featuredImage: img(r.featured_image),
});

export function supabaseSource(url: string, key: string): ContentSource {
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  return {
    async pageByPath(p) {
      const page = check<PageRow | null>(await db.from("pages").select(`${FULL}, kind, parent_id`).eq("path", p).maybeSingle());
      if (page) return { ...base(page), kind: page.kind, parentId: page.parent_id ?? undefined } satisfies Page;
      const member = check<FullRow | null>(await db.from("team").select(TEAM_FULL).eq("path", p).maybeSingle());
      if (member) return { ...base(member), kind: "team" } satisfies Page;
      return null;
    },

    async pagePaths() {
      const [pages, team] = await Promise.all([db.from("pages").select("path"), db.from("team").select("path")]);
      return [...check<{ path: string }[]>(pages), ...check<{ path: string }[]>(team)].map((r) => r.path);
    },

    async services() {
      const rows = check<ItemRow[]>(await db.from("pages").select(LINK).eq("kind", "service").order("sort_order"));
      return rows.map(toLink);
    },

    async team() {
      const rows = check<ItemRow[]>(await db.from("team").select(LINK.replace("title", "title:name")).order("sort_order"));
      return rows.map(toLink);
    },

    async projects() {
      const rows = check<(ItemRow & JobRow & Pick<ProjectRow, "project_categories" | "project_tags">)[]>(
        await db.from("projects").select(`${ITEM}, client, location, types, ${PROJECT_TERMS}`).order("published_at", { ascending: false }),
      );
      return rows.map(
        (r): ProjectSummary => ({
          id: r.id,
          slug: r.slug,
          path: r.path,
          title: r.title,
          date: r.published_at,
          featuredImage: img(r.featured_image),
          excerpt: r.excerpt,
          categories: slugs(r.project_categories, "categories"),
          tags: slugs(r.project_tags, "tags"),
          client: r.client ?? undefined,
          location: r.location ?? undefined,
          types: r.types,
        }),
      );
    },

    async project(slug) {
      const r = check<ProjectRow | null>(await db.from("projects").select(`${FULL}, ${PROJECT_TERMS}`).eq("slug", slug).maybeSingle());
      if (!r) return null;
      return { ...base(r), categories: slugs(r.project_categories, "categories"), tags: slugs(r.project_tags, "tags") } satisfies Project;
    },

    async posts() {
      const rows = check<(ItemRow & Pick<NewsRow, "news_categories">)[]>(
        await db.from("news").select(`${ITEM}, ${NEWS_TERMS}`).order("published_at", { ascending: false }),
      );
      return rows.map(
        (r): Summary => ({
          id: r.id,
          slug: r.slug,
          path: r.path,
          title: r.title,
          date: r.published_at,
          featuredImage: img(r.featured_image),
          excerpt: r.excerpt,
          categories: slugs(r.news_categories, "categories"),
        }),
      );
    },

    async postByPath(p) {
      const r = check<NewsRow | null>(await db.from("news").select(`${FULL}, ${NEWS_TERMS}`).eq("path", p).maybeSingle());
      if (!r) return null;
      return { ...base(r), categories: slugs(r.news_categories, "categories") } satisfies Post;
    },

    async postPaths() {
      return check<{ path: string }[]>(await db.from("news").select("path")).map((r) => r.path);
    },

    async taxonomies() {
      const TERM = "id, slug, name, description, path, seo";
      const [cats, tags] = await Promise.all([
        db.from("categories").select(`${TERM}, kind, project_categories(count), news_categories(count)`).order("sort_order").order("name"),
        db.from("tags").select(`${TERM}, project_tags(count)`).order("name"),
      ]);
      type Counted = TermRow & Record<string, unknown>;
      const count = (r: Counted, rel: string) => (r[rel] as { count: number }[] | undefined)?.[0]?.count ?? 0;
      const term = (r: Counted, rel: string): Term => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        description: r.description,
        path: r.path,
        count: count(r, rel),
        seo: r.seo,
      });
      const catRows = check<(Counted & { kind: "project" | "news" })[]>(cats);
      return {
        projectCategories: catRows.filter((r) => r.kind === "project").map((r) => term(r, "project_categories")),
        newsCategories: catRows.filter((r) => r.kind === "news").map((r) => term(r, "news_categories")),
        projectTags: check<Counted[]>(tags).map((r) => term(r, "project_tags")),
      } satisfies Taxonomies;
    },

    async sitemap() {
      const COLS = "path, modified:modified_at, image:featured_image->>src, noindex:seo->noindex";
      const results = await Promise.all(["pages", "team", "projects", "news"].map((t) => db.from(t).select(COLS)));
      return results.flatMap((r) =>
        check<{ path: string; modified: string; image: string | null; noindex: boolean | null }[]>(r).map(
          (x): SitemapEntry => ({ path: x.path, modified: x.modified, image: x.image ?? undefined, noindex: x.noindex ?? undefined }),
        ),
      );
    },
  };
}
