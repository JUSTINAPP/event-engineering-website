/**
 * Redirects from the old WordPress URLs. Imported by next.config.ts and by the
 * content build (to rewrite internal links so they never hit a redirect).
 *
 * Sources are written without a trailing slash: with `trailingSlash: true`,
 * Next.js normalises `/old` and `/old/` to the same path before matching.
 * Matching is case-insensitive, so never add a source that differs from a
 * real page only by case (e.g. /CONTACT-US loops on /contact-us/).
 */
import { EMPTY_TERMS, SLUG_RENAMES } from "./content/config";

export type Redirect = { source: string; destination: string; permanent: boolean };

const prefix = { page: "", post: "", project: "/project" } as const;

/** Fixed slugs (-2 suffixes, test slugs, numeric slugs). */
export const slugRedirects: Redirect[] = Object.entries(SLUG_RENAMES).flatMap(([type, map]) =>
  Object.entries(map).map(([from, to]) => {
    const p = prefix[type as keyof typeof prefix];
    return { source: `${p}/${from}`, destination: `${p}/${to}${to ? "/" : ""}`, permanent: true };
  }),
);

/** Other old URLs: already redirected on the live site, or linked but now 404. */
export const legacyRedirects: Redirect[] = [
  // Already redirected by the live WordPress site
  { source: "/home", destination: "/", permanent: true },
  { source: "/author/:slug", destination: "/", permanent: true },
  // WordPress archives that are not rebuilt
  { source: "/footer", destination: "/", permanent: true },
  { source: "/project", destination: "/engineering-portfolio/", permanent: true },
  { source: "/uncategorized", destination: "/news/", permanent: true },
  { source: "/category/news", destination: "/news/", permanent: true },
  { source: "/category/uncategorized", destination: "/news/", permanent: true },
  ...EMPTY_TERMS.project_category.map((s) => ({
    source: `/project_category/${s}`,
    destination: "/engineering-portfolio/",
    permanent: true,
  })),
  ...EMPTY_TERMS.project_tag.map((s) => ({
    source: `/project_tag/${s}`,
    destination: "/engineering-portfolio/",
    permanent: true,
  })),
  // Yoast sitemaps (may still be submitted in Search Console)
  ...["sitemap_index", "page-sitemap", "post-sitemap", "project-sitemap", "category-sitemap", "project_category-sitemap", "project_tag-sitemap"].map(
    (name) => ({ source: `/${name}.xml`, destination: "/sitemap.xml", permanent: true }),
  ),
  // Older site URLs still linked from content (404 on the live site today)
  { source: "/film-production", destination: "/film-tv/", permanent: true },
  { source: "/rigging-theatre-stages", destination: "/high-risk-works-and-specialist-rigging-design/", permanent: true },
  { source: "/services/commercial-fitouts", destination: "/engineering-services/", permanent: true },
  { source: "/structural-event-engineering-services", destination: "/engineering-services/", permanent: true },
  { source: "/structural-event-engineering-sydney", destination: "/engineering-services/", permanent: true },
  { source: "/temporary-permanent-public-artwork", destination: "/public-art/", permanent: true },
];

export const redirects: Redirect[] = [...slugRedirects, ...legacyRedirects];

/** Resolve an old path to its new path (exact matches only, case-insensitive). */
export function resolveRedirect(path: string): string | null {
  const clean = "/" + path.replace(/^\/+|\/+$/g, "");
  for (const r of redirects) {
    if (r.source.includes(":")) {
      const re = new RegExp("^" + r.source.replace(/:[a-z]+/gi, "[^/]+") + "$", "i");
      if (re.test(clean)) return r.destination;
    } else if (r.source.toLowerCase() === clean.toLowerCase()) {
      return r.destination;
    }
  }
  return null;
}
