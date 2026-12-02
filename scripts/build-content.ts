/**
 * Convert the raw WordPress export (data/wordpress-export/) into the site's
 * normalised content model (data/content/*.json), read by lib/content.
 *
 *   npm run content        (also runs automatically before dev and build)
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { EMPTY_TERMS, SERVICE_SLUGS, SKIPPED, SLUG_RENAMES, TEAM_SLUGS } from "../lib/content/config";
import type { Block, Page, Post, Project, Section, Seo, Taxonomies, Term } from "../lib/content/types";
import { excerpt, plainText } from "./content/clean-html";
import { convertRenderedDivi, wpPathOf, type ConvertContext } from "./content/divi-html";
import { convertShortcodeDivi, isShortcodeContent } from "./content/divi-shortcodes";
import type { RawStyles } from "./content/divi-styles";
import { MediaLibrary, type WpMedia } from "./content/media";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "data/wordpress-export");
const OUT = path.join(ROOT, "data/content");

type WpItem = {
  id: number;
  slug: string;
  link: string;
  parent?: number;
  date: string;
  modified: string;
  featured_media?: number;
  title: { rendered: string };
  content: { rendered: string };
  excerpt?: { rendered: string };
  categories?: number[];
  project_category?: number[];
  project_tag?: number[];
  yoast_head_json?: { title?: string; description?: string; og_image?: { url: string }[] };
};
type WpTerm = { id: number; slug: string; name: string; description: string; count: number; link: string };

const read = <T>(name: string): T => JSON.parse(readFileSync(path.join(SRC, `${name}.json`), "utf8"));
const decode = (s: string) => plainText(s);

const wp = {
  pages: read<WpItem[]>("pages"),
  projects: read<WpItem[]>("projects"),
  posts: read<WpItem[]>("posts"),
  media: read<WpMedia[]>("media"),
  projectCategories: read<WpTerm[]>("project_categories"),
  projectTags: read<WpTerm[]>("project_tags"),
  categories: read<WpTerm[]>("categories"),
  /** Divi design settings read from the live site's CSS (scripts/fetch-divi-styles.ts). */
  diviStyles: read<Record<string, RawStyles>>("divi-styles"),
};

const media = new MediaLibrary(wp.media);
const skipped: string[] = [];
const isSkipped = (type: string, slug: string) => {
  const reason = SKIPPED[`${type}:${slug}`];
  if (reason) skipped.push(`${type} ${slug}: ${reason}`);
  return !!reason;
};
const rename = (type: keyof typeof SLUG_RENAMES, slug: string) => SLUG_RENAMES[type][slug] ?? slug;

// ---- 1. Work out every new path first, so links can be rewritten while converting.
const paths = new Map<string, string>(); // wp path -> new path
const projectSlugByWpPath = new Map<string, string>();
const pageById = new Map(wp.pages.map((p) => [p.id, p]));

function pagePath(p: WpItem): string {
  const slug = rename("page", p.slug);
  if (!slug) return "/";
  const parent = p.parent ? pageById.get(p.parent) : undefined;
  return (parent ? pagePath(parent) : "/") + slug + "/";
}
for (const p of wp.pages) paths.set(wpPathOf(p.link), pagePath(p));
for (const p of wp.posts) paths.set(wpPathOf(p.link), `/${rename("post", p.slug)}/`);
for (const p of wp.projects) {
  const slug = rename("project", p.slug);
  paths.set(wpPathOf(p.link), `/project/${slug}/`);
  projectSlugByWpPath.set(wpPathOf(p.link), slug);
}
const termPath = {
  project_category: (t: WpTerm) => `/project_category/${t.slug}/`,
  project_tag: (t: WpTerm) => `/project_tag/${t.slug}/`,
  category: (t: WpTerm) => (t.slug === "news" ? "/news/" : `/news/`),
};
for (const t of wp.projectCategories) paths.set(wpPathOf(t.link), termPath.project_category(t));
for (const t of wp.projectTags) paths.set(wpPathOf(t.link), termPath.project_tag(t));
for (const t of wp.categories) paths.set(wpPathOf(t.link), termPath.category(t));
// Skipped duplicate project points at the version that replaced it
paths.set("/project/major-production-released-2017/", "/project/major-production-released-2017/");

const ctx: ConvertContext = { paths, media, projectSlugByWpPath, unknownModules: new Map() };
const projectCatById = new Map(wp.projectCategories.map((c) => [c.id, c.slug]));

// ---- 2. Convert
/** A copy of the old site footer pasted into page content (logo + "Copyright"). */
function isOldFooter(s: Section): boolean {
  const blocks = s.rows.flatMap((r) => r.columns.flatMap((c) => c.blocks));
  const hasLogo = blocks.some((b) => b.type === "image" && /EVENT-ENGINEERING_EXT/i.test(b.image.src));
  const hasCopyright = blocks.some((b) => b.type === "html" && /copyright/i.test(b.html));
  return hasLogo && hasCopyright;
}

const removedFooters: string[] = [];
function convert(item: WpItem, type: "page" | "post" | "project"): Section[] {
  const html = item.content.rendered;
  const itemCtx = { ...ctx, rawStyles: wp.diviStyles[`${type}:${item.slug}`] };
  const sections = isShortcodeContent(html) ? convertShortcodeDivi(html, itemCtx, projectCatById) : convertRenderedDivi(html, itemCtx);
  const kept = sections.filter((s) => !isOldFooter(s));
  if (kept.length !== sections.length) removedFooters.push(item.slug);
  return kept;
}

function seo(item: WpItem): Seo {
  const y = item.yoast_head_json ?? {};
  return {
    title: y.title ? decode(y.title) : undefined,
    description: y.description ? decode(y.description) : undefined,
    image: y.og_image?.[0]?.url,
  };
}

function textOf(sections: Section[]): string {
  const parts: string[] = [];
  const visit = (b: Block) => {
    if (b.type === "html") parts.push(plainText(b.html));
    if (b.type === "card" && b.html) parts.push(plainText(b.html));
  };
  sections.forEach((s) => s.rows.forEach((r) => r.columns.forEach((c) => c.blocks.forEach(visit))));
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

function base(item: WpItem, newPath: string, sections: Section[]) {
  const title = decode(item.title.rendered);
  // Prefer the hand-written WordPress excerpt; otherwise use the start of the body text.
  const wpExcerpt = plainText(item.excerpt?.rendered ?? "").replace(/\s*(\[(…|&hellip;|\.\.\.)\]|…)\s*$/, "").trim();
  let text = wpExcerpt || textOf(sections);
  // Divi content often repeats the title as its first line
  if (!wpExcerpt && text.toLowerCase().startsWith(title.toLowerCase())) text = text.slice(title.length).trim();
  return {
    id: item.id,
    slug: newPath.split("/").filter(Boolean).pop() ?? "",
    path: newPath,
    wpPath: wpPathOf(item.link),
    title,
    date: item.date,
    modified: item.modified,
    featuredImage: media.image({ id: item.featured_media }),
    seo: seo(item),
    sections,
    excerpt: excerpt(text, wpExcerpt ? 400 : 180),
  };
}

const pages: Page[] = wp.pages
  .filter((p) => !isSkipped("page", p.slug))
  .map((p) => ({
    ...base(p, pagePath(p), convert(p, "page")),
    kind: (SERVICE_SLUGS as readonly string[]).includes(p.slug)
      ? ("service" as const)
      : (TEAM_SLUGS as readonly string[]).includes(p.slug)
        ? ("team" as const)
        : ("page" as const),
    parentId: p.parent || undefined,
  }));

const projects: Project[] = wp.projects
  .filter((p) => !isSkipped("project", p.slug))
  .map((p) => {
    // The shared "More work" grid is replaced by related projects in the template.
    const sections = convert(p, "project").filter((s) => s.role !== "more-work");
    return {
      ...base(p, `/project/${rename("project", p.slug)}/`, sections),
      categories: (p.project_category ?? []).map((id) => projectCatById.get(id)).filter((s): s is string => !!s),
      tags: (p.project_tag ?? [])
        .map((id) => wp.projectTags.find((t) => t.id === id)?.slug)
        .filter((s): s is string => !!s),
    };
  })
  .sort((a, b) => b.date.localeCompare(a.date));

const newsCatById = new Map(wp.categories.map((c) => [c.id, c.slug]));
const posts: Post[] = wp.posts
  .filter((p) => !isSkipped("post", p.slug))
  .map((p) => ({
    ...base(p, `/${rename("post", p.slug)}/`, convert(p, "post")),
    categories: (p.categories ?? []).map((id) => newsCatById.get(id)).filter((s): s is string => !!s),
  }))
  .sort((a, b) => b.date.localeCompare(a.date));

const term = (t: WpTerm, p: string): Term => ({
  id: t.id,
  slug: t.slug,
  name: decode(t.name),
  description: decode(t.description),
  count: t.count,
  path: p,
});
const taxonomies: Taxonomies = {
  projectCategories: wp.projectCategories
    .filter((t) => !(EMPTY_TERMS.project_category as readonly string[]).includes(t.slug))
    .map((t) => term(t, termPath.project_category(t))),
  projectTags: wp.projectTags
    .filter((t) => !(EMPTY_TERMS.project_tag as readonly string[]).includes(t.slug))
    .map((t) => term(t, termPath.project_tag(t))),
  newsCategories: wp.categories.filter((t) => t.count > 0).map((t) => term(t, termPath.category(t))),
};

// ---- 3. Write
mkdirSync(OUT, { recursive: true });
const write = (name: string, data: unknown) => writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(data));
write("pages", pages);
write("projects", projects);
write("posts", posts);
write("taxonomies", taxonomies);
// Every page path, read by proxy.ts to send a real 404 for anything else
const routePaths = [
  ...pages.map((p) => p.path),
  ...posts.map((p) => p.path),
  ...projects.map((p) => p.path),
  ...taxonomies.projectCategories.map((t) => t.path),
  ...taxonomies.projectTags.map((t) => t.path),
  "/news/",
];
write("paths", [...new Set(routePaths)].sort());

// ---- 4. Report
const allPaths = [...pages, ...projects, ...posts].map((x) => x.path);
const dupes = allPaths.filter((p, i) => allPaths.indexOf(p) !== i);
console.log(
  `content: ${pages.length} pages (${pages.filter((p) => p.kind === "service").length} services, ${pages.filter((p) => p.kind === "team").length} team), ` +
    `${projects.length} projects, ${posts.length} posts -> data/content/`,
);
if (skipped.length) console.log("  skipped:\n    " + skipped.join("\n    "));
if (removedFooters.length) console.log("  removed embedded old footer from:", removedFooters.join(", "));
if (ctx.unknownModules.size) console.log("  unknown Divi modules (kept as cleaned HTML):", Object.fromEntries(ctx.unknownModules));
if (media.unmatched.size) console.log(`  ${media.unmatched.size} images not in the media library (kept as plain URLs)`);
if (dupes.length) {
  console.error("  DUPLICATE PATHS:", dupes);
  process.exit(1);
}
