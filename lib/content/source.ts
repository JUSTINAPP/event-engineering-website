import type { Page, PageLink, Post, Project, ProjectSummary, Summary, Taxonomies } from "./types";

/**
 * Where content comes from. lib/content/index.ts picks one:
 * Supabase when its env vars are set, otherwise the JSON built from the WordPress export.
 * Both return the same types, so the app can't tell them apart.
 */
export interface ContentSource {
  pageByPath(path: string): Promise<Page | null>;
  /** Paths of every page, including service and team pages. */
  pagePaths(): Promise<string[]>;
  /** The service pages, in menu order. */
  services(): Promise<PageLink[]>;
  /** Team members, in display order. */
  team(): Promise<PageLink[]>;
  /** All projects, newest first. */
  projects(): Promise<ProjectSummary[]>;
  project(slug: string): Promise<Project | null>;
  /** All news posts, newest first. */
  posts(): Promise<Summary[]>;
  postByPath(path: string): Promise<Post | null>;
  postPaths(): Promise<string[]>;
  taxonomies(): Promise<Taxonomies>;
  /** Every page, project and post, for the sitemap. */
  sitemap(): Promise<SitemapEntry[]>;
}

export type SitemapEntry = { path: string; modified: string; image?: string; noindex?: boolean };

export const sitemapEntry = (x: Page | Project | Post): SitemapEntry => ({
  path: x.path,
  modified: x.modified,
  image: x.featuredImage?.src,
  noindex: x.seo.noindex,
});

export const pageLink = (p: Page): PageLink => ({
  id: p.id,
  slug: p.slug,
  path: p.path,
  title: p.title,
  excerpt: p.excerpt,
  featuredImage: p.featuredImage,
});

export const summary = (x: Project | Post): Summary => ({
  id: x.id,
  slug: x.slug,
  path: x.path,
  title: x.title,
  date: x.date,
  featuredImage: x.featuredImage,
  excerpt: x.excerpt,
  categories: x.categories,
});
