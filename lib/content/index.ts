/**
 * The only place the app loads content from.
 *
 * Reads Supabase when NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
 * are set (./supabase.ts), and otherwise the JSON built from the WordPress export
 * by scripts/build-content.ts (./json.ts). Both return the types in ./types.
 *
 * Results are cached. JSON only changes on a new build; Supabase content is
 * refreshed hourly, or straight away with revalidateTag("pages" | "projects" |
 * "posts" | "taxonomies").
 */
import { cacheLife, cacheTag } from "next/cache";
import { supabasePublicConfig } from "../supabase/config";
import { jsonSource } from "./json";
import type { ContentSource, SitemapEntry } from "./source";
import { supabaseSource } from "./supabase";
import type { Page, PageLink, Post, Project, ProjectSummary, Summary, Taxonomies, Term } from "./types";

export type * from "./types";
export type { SitemapEntry } from "./source";

const supabase = supabasePublicConfig();
const source: ContentSource = supabase ? supabaseSource(supabase.url, supabase.key) : jsonSource;

/** Cache a content read under a tag. */
function cached(tag: string) {
  if (supabase) cacheLife("hours");
  else cacheLife("max");
  cacheTag(tag);
}

const norm = (p: string) => ("/" + p.replace(/^\/+|\/+$/g, "") + "/").replace("//", "/");

// ---------------------------------------------------------------- pages

export async function getPageByPath(p: string): Promise<Page | null> {
  "use cache";
  cached("pages");
  return source.pageByPath(norm(p));
}

/** Paths of all pages (incl. team and services), for static generation. */
export async function getPagePaths(): Promise<string[]> {
  "use cache";
  cached("pages");
  return source.pagePaths();
}

export async function getServices(): Promise<PageLink[]> {
  "use cache";
  cached("pages");
  return source.services();
}

export async function getTeam(): Promise<PageLink[]> {
  "use cache";
  cached("pages");
  return source.team();
}

// ---------------------------------------------------------------- projects

const toSummary = (p: ProjectSummary): Summary => ({
  id: p.id,
  slug: p.slug,
  path: p.path,
  title: p.title,
  date: p.date,
  featuredImage: p.featuredImage,
  excerpt: p.excerpt,
  categories: p.categories,
});

export async function getProjects(): Promise<Summary[]> {
  "use cache";
  cached("projects");
  return (await source.projects()).map(toSummary);
}

export async function getProject(slug: string): Promise<Project | null> {
  "use cache";
  cached("projects");
  return source.project(slug);
}

/** Every project with its job details, for the filterable portfolio. */
export async function getPortfolio(): Promise<ProjectSummary[]> {
  "use cache";
  cached("projects");
  return source.projects();
}

/** Projects for a grid: explicit slugs in order, else by tag, else by category, else all. */
export async function getProjectGrid(opts: { slugs?: string[]; categories?: string[]; tag?: string }): Promise<Summary[]> {
  "use cache";
  cached("projects");
  const all = await source.projects();
  if (opts.slugs?.length) {
    return opts.slugs.map((s) => all.find((p) => p.slug === s)).filter((p) => !!p).map(toSummary);
  }
  if (opts.tag) return all.filter((p) => p.tags.includes(opts.tag!)).map(toSummary);
  if (opts.categories?.length) return all.filter((p) => p.categories.some((c) => opts.categories!.includes(c))).map(toSummary);
  return all.map(toSummary);
}

/** Other projects sharing the most categories, newest first. */
export async function getRelatedProjects(slug: string, limit = 6): Promise<Summary[]> {
  "use cache";
  cached("projects");
  const all = await source.projects();
  const me = all.find((p) => p.slug === slug);
  if (!me) return [];
  // "event-home-page" is a WordPress display flag, not a real category
  const cats = me.categories.filter((c) => c !== "event-home-page");
  return all
    .filter((p) => p.slug !== slug && p.featuredImage)
    .map((p) => ({ p, score: p.categories.filter((c) => cats.includes(c)).length }))
    .sort((a, b) => b.score - a.score || b.p.date.localeCompare(a.p.date))
    .slice(0, limit)
    .map(({ p }) => toSummary(p));
}

// ---------------------------------------------------------------- news

export async function getPosts(): Promise<Summary[]> {
  "use cache";
  cached("posts");
  return source.posts();
}

export async function getPostByPath(p: string): Promise<Post | null> {
  "use cache";
  cached("posts");
  return source.postByPath(norm(p));
}

export async function getPostPaths(): Promise<string[]> {
  "use cache";
  cached("posts");
  return source.postPaths();
}

// ---------------------------------------------------------------- taxonomies

export async function getTaxonomies(): Promise<Taxonomies> {
  "use cache";
  cached("taxonomies");
  return source.taxonomies();
}

/** Every indexable page, project and post, plus the project archives, for sitemap.xml. */
export async function getSitemapEntries(): Promise<SitemapEntry[]> {
  "use cache";
  cached("pages");
  cacheTag("projects");
  cacheTag("posts");
  cacheTag("taxonomies");
  const [items, t] = await Promise.all([source.sitemap(), source.taxonomies()]);
  const terms = [...t.projectCategories, ...t.projectTags].map(
    (x): SitemapEntry => ({ path: x.path, modified: "", noindex: x.seo?.noindex }),
  );
  return [...items, ...terms].filter((x) => !x.noindex);
}

export async function getProjectTerm(kind: "category" | "tag", slug: string): Promise<Term | null> {
  const t = await getTaxonomies();
  return (kind === "category" ? t.projectCategories : t.projectTags).find((x) => x.slug === slug) ?? null;
}
