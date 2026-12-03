/** Content from the JSON that scripts/build-content.ts writes to data/content/. */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { SERVICE_SLUGS, TEAM_SLUGS } from "./config";
import { pageLink, sitemapEntry, summary, type ContentSource } from "./source";
import type { Page, Post, Project, Taxonomies } from "./types";

const DIR = path.join(process.cwd(), "data", "content");

async function load<T>(name: "pages" | "projects" | "posts" | "taxonomies"): Promise<T> {
  return JSON.parse(await readFile(path.join(DIR, `${name}.json`), "utf8")) as T;
}

const inOrder = (pages: Page[], slugs: readonly string[]) =>
  slugs.map((s) => pages.find((p) => p.slug === s)).filter((p): p is Page => !!p).map(pageLink);

export const jsonSource: ContentSource = {
  async pageByPath(p) {
    return (await load<Page[]>("pages")).find((x) => x.path === p) ?? null;
  },
  async pagePaths() {
    return (await load<Page[]>("pages")).map((p) => p.path);
  },
  async services() {
    return inOrder(await load<Page[]>("pages"), SERVICE_SLUGS);
  },
  async team() {
    return inOrder(await load<Page[]>("pages"), TEAM_SLUGS);
  },
  async projects() {
    return (await load<Project[]>("projects")).map((p) => ({ ...summary(p), tags: p.tags }));
  },
  async project(slug) {
    return (await load<Project[]>("projects")).find((p) => p.slug === slug) ?? null;
  },
  async posts() {
    return (await load<Post[]>("posts")).map(summary);
  },
  async postByPath(p) {
    return (await load<Post[]>("posts")).find((x) => x.path === p) ?? null;
  },
  async postPaths() {
    return (await load<Post[]>("posts")).map((p) => p.path);
  },
  async taxonomies() {
    return load<Taxonomies>("taxonomies");
  },
  async sitemap() {
    const [pages, projects, posts] = await Promise.all([
      load<Page[]>("pages"),
      load<Project[]>("projects"),
      load<Post[]>("posts"),
    ]);
    return [...pages, ...projects, ...posts].map(sitemapEntry);
  },
};
