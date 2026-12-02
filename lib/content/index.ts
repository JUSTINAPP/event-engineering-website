/**
 * The only place the app loads content from.
 *
 * Today this reads the JSON produced by scripts/build-content.ts (data/content/).
 * To move to Supabase, replace `load()` and the queries below; keep the
 * exported function signatures and the types in ./types.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife, cacheTag } from "next/cache";
import { SERVICE_SLUGS, TEAM_SLUGS } from "./config";
import type { Page, Post, Project, Summary, Taxonomies, Term } from "./types";

export type * from "./types";

const DIR = path.join(process.cwd(), "data", "content");

async function load<T>(name: "pages" | "projects" | "posts" | "taxonomies"): Promise<T> {
  return JSON.parse(await readFile(path.join(DIR, `${name}.json`), "utf8")) as T;
}

const norm = (p: string) => ("/" + p.replace(/^\/+|\/+$/g, "") + "/").replace("//", "/");

function summary(x: Project | Post): Summary {
  return {
    id: x.id,
    slug: x.slug,
    path: x.path,
    title: x.title,
    date: x.date,
    featuredImage: x.featuredImage,
    excerpt: x.excerpt,
    categories: x.categories,
  };
}

// ---------------------------------------------------------------- pages

export async function getPageByPath(p: string): Promise<Page | null> {
  "use cache";
  cacheLife("max");
  cacheTag("pages");
  const pages = await load<Page[]>("pages");
  return pages.find((x) => x.path === norm(p)) ?? null;
}

/** Paths of all pages (incl. team and services), for static generation. */
export async function getPagePaths(): Promise<string[]> {
  "use cache";
  cacheLife("max");
  cacheTag("pages");
  return (await load<Page[]>("pages")).map((p) => p.path);
}

type PageLink = Pick<Page, "id" | "slug" | "path" | "title" | "excerpt" | "featuredImage">;
const pageLink = (p: Page): PageLink => ({
  id: p.id,
  slug: p.slug,
  path: p.path,
  title: p.title,
  excerpt: p.excerpt,
  featuredImage: p.featuredImage,
});

export async function getServices(): Promise<PageLink[]> {
  "use cache";
  cacheLife("max");
  cacheTag("pages");
  const pages = await load<Page[]>("pages");
  return SERVICE_SLUGS.map((s) => pages.find((p) => p.slug === s)).filter((p): p is Page => !!p).map(pageLink);
}

export async function getTeam(): Promise<PageLink[]> {
  "use cache";
  cacheLife("max");
  cacheTag("pages");
  const pages = await load<Page[]>("pages");
  return TEAM_SLUGS.map((s) => pages.find((p) => p.slug === s)).filter((p): p is Page => !!p).map(pageLink);
}

// ---------------------------------------------------------------- projects

export async function getProjects(): Promise<Summary[]> {
  "use cache";
  cacheLife("max");
  cacheTag("projects");
  return (await load<Project[]>("projects")).map(summary);
}

export async function getProject(slug: string): Promise<Project | null> {
  "use cache";
  cacheLife("max");
  cacheTag("projects");
  return (await load<Project[]>("projects")).find((p) => p.slug === slug) ?? null;
}

/** Projects for a grid: explicit slugs in order, else by category, else all. */
export async function getProjectGrid(opts: { slugs?: string[]; categories?: string[]; tag?: string }): Promise<Summary[]> {
  "use cache";
  cacheLife("max");
  cacheTag("projects");
  const all = await load<Project[]>("projects");
  if (opts.slugs?.length) {
    return opts.slugs.map((s) => all.find((p) => p.slug === s)).filter((p): p is Project => !!p).map(summary);
  }
  if (opts.tag) return all.filter((p) => p.tags.includes(opts.tag!)).map(summary);
  if (opts.categories?.length) return all.filter((p) => p.categories.some((c) => opts.categories!.includes(c))).map(summary);
  return all.map(summary);
}

/** Other projects sharing the most categories, newest first. */
export async function getRelatedProjects(slug: string, limit = 6): Promise<Summary[]> {
  "use cache";
  cacheLife("max");
  cacheTag("projects");
  const all = await load<Project[]>("projects");
  const me = all.find((p) => p.slug === slug);
  if (!me) return [];
  // "event-home-page" is a WordPress display flag, not a real category
  const cats = me.categories.filter((c) => c !== "event-home-page");
  return all
    .filter((p) => p.slug !== slug && p.featuredImage)
    .map((p) => ({ p, score: p.categories.filter((c) => cats.includes(c)).length }))
    .sort((a, b) => b.score - a.score || b.p.date.localeCompare(a.p.date))
    .slice(0, limit)
    .map(({ p }) => summary(p));
}

// ---------------------------------------------------------------- news

export async function getPosts(): Promise<Summary[]> {
  "use cache";
  cacheLife("max");
  cacheTag("posts");
  return (await load<Post[]>("posts")).map(summary);
}

export async function getPostByPath(p: string): Promise<Post | null> {
  "use cache";
  cacheLife("max");
  cacheTag("posts");
  return (await load<Post[]>("posts")).find((x) => x.path === norm(p)) ?? null;
}

export async function getPostPaths(): Promise<string[]> {
  "use cache";
  cacheLife("max");
  cacheTag("posts");
  return (await load<Post[]>("posts")).map((p) => p.path);
}

// ---------------------------------------------------------------- taxonomies

export async function getTaxonomies(): Promise<Taxonomies> {
  "use cache";
  cacheLife("max");
  cacheTag("taxonomies");
  return load<Taxonomies>("taxonomies");
}

export async function getProjectTerm(kind: "category" | "tag", slug: string): Promise<Term | null> {
  const t = await getTaxonomies();
  return (kind === "category" ? t.projectCategories : t.projectTags).find((x) => x.slug === slug) ?? null;
}
