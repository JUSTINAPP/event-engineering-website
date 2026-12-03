/**
 * Convert the raw WordPress export (data/wordpress-export/) into the site's
 * normalised content model. Used by scripts/build-content.ts (writes the JSON
 * that lib/content falls back to) and scripts/import-supabase.ts.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { EMPTY_TERMS, SERVICE_SLUGS, SKIPPED, SLUG_RENAMES, TEAM_SLUGS } from "../../lib/content/config";
import type { Block, Page, Post, Project, Section, Seo, Taxonomies, Term } from "../../lib/content/types";
import { approvedAltText } from "./alt-text";
import { excerpt, plainText } from "./clean-html";
import { convertRenderedDivi, wpPathOf, type ConvertContext } from "./divi-html";
import { convertShortcodeDivi, isShortcodeContent } from "./divi-shortcodes";
import type { RawStyles } from "./divi-styles";
import { MediaLibrary, type WpMedia } from "./media";

const SRC = path.resolve(import.meta.dirname, "../../data/wordpress-export");

export type WpItem = {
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
  yoast_head_json?: Yoast;
};
type Yoast = {
  title?: string;
  description?: string;
  og_title?: string;
  og_description?: string;
  og_image?: { url: string; width?: number; height?: number }[];
  robots?: { index?: string };
};
export type WpTerm = {
  id: number;
  slug: string;
  name: string;
  description: string;
  count: number;
  link: string;
  yoast_head_json?: Yoast;
};

const read = <T>(name: string): T => JSON.parse(readFileSync(path.join(SRC, `${name}.json`), "utf8"));
const decode = (s: string) => plainText(s);

export type BuiltContent = {
  pages: Page[];
  projects: Project[];
  posts: Post[];
  taxonomies: Taxonomies;
  /** Every page path on the site, for proxy.ts */
  routePaths: string[];
  /** The raw WordPress media library */
  media: WpMedia[];
  report: {
    skipped: string[];
    removedFooters: string[];
    unknownModules: Map<string, number>;
    unmatchedImages: number;
  };
};

export function buildContent(): BuiltContent {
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

  const media = new MediaLibrary(wp.media, approvedAltText());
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

  /**
   * SEO fields from Yoast. Yoast marks every news post noindex (so the live
   * sitemap leaves them out); posts are meant to be indexed now, so their
   * noindex isn't carried over. Nothing else is noindex in the export.
   */
  function seo(y: Yoast | undefined, type: "page" | "post" | "project" | "term"): Seo {
    y ??= {};
    const ogTitle = y.og_title ? decode(y.og_title) : undefined;
    const ogDescription = y.og_description ? decode(y.og_description) : undefined;
    const image = y.og_image?.[0];
    const out: Seo = {
      title: y.title ? decode(y.title) : undefined,
      description: y.description ? decode(y.description) : undefined,
      ogTitle,
      ogDescription,
      image: image?.url,
      imageWidth: image?.width,
      imageHeight: image?.height,
      noindex: type !== "post" && y.robots?.index === "noindex" ? true : undefined,
    };
    return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined)) as Seo;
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

  function base(item: WpItem, newPath: string, sections: Section[], type: "page" | "post" | "project") {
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
      seo: seo(item.yoast_head_json, type),
      sections,
      excerpt: excerpt(text, wpExcerpt ? 400 : 180),
    };
  }

  const pages: Page[] = wp.pages
    .filter((p) => !isSkipped("page", p.slug))
    .map((p) => ({
      ...base(p, pagePath(p), convert(p, "page"), "page"),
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
        ...base(p, `/project/${rename("project", p.slug)}/`, sections, "project"),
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
      ...base(p, `/${rename("post", p.slug)}/`, convert(p, "post"), "post"),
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
    seo: seo(t.yoast_head_json, "term"),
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

  const routePaths = [
    ...pages.map((p) => p.path),
    ...posts.map((p) => p.path),
    ...projects.map((p) => p.path),
    ...taxonomies.projectCategories.map((t) => t.path),
    ...taxonomies.projectTags.map((t) => t.path),
    "/news/",
  ];
  return {
    pages,
    projects,
    posts,
    taxonomies,
    routePaths: [...new Set(routePaths)].sort(),
    media: wp.media,
    report: { skipped, removedFooters, unknownModules: ctx.unknownModules, unmatchedImages: media.unmatched.size },
  };
}
