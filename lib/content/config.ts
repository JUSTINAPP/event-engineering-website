/**
 * Site structure decisions made during the WordPress migration.
 * Used by both the content build (scripts/build-content.ts) and the app.
 */

export const WP_ORIGIN = "https://www.eventengineering.com.au";

/** The six service pages, in nav order (WordPress page slugs = new slugs). */
export const SERVICE_SLUGS = [
  "public-art",
  "film-tv",
  "events",
  "high-risk-works-and-specialist-rigging-design",
  "project-management",
  "reporting",
] as const;

/** Individual person pages are team members (no team post type in WordPress). */
export const TEAM_SLUGS = [
  "jeremy-sparks",
  "reinaldo-tucki",
  "morgan-sheehy",
  "michael-sheehy",
  "damian-ferrari",
  "tatiana-bolshakova",
] as const;

/** WordPress items not migrated. key = `${type}:${wpSlug}` */
export const SKIPPED: Record<string, string> = {
  "page:footer": "Divi footer layout stored as a page, not real content",
  "project:major-production-released-2017":
    "Older, shorter duplicate of major-production-released-2017-2, which now uses the clean slug",
};

/**
 * Slug fixes: WordPress slug -> new slug, per content type.
 * Each one also becomes a permanent redirect (see lib/redirects.ts).
 */
export const SLUG_RENAMES: Record<"page" | "post" | "project", Record<string, string>> = {
  page: {
    "home-2": "", // front page, served at /
    "contact-us-2": "contact-us",
    "news-2": "news",
    "dilapidation-reports-2": "dilapidation-reports",
    "public-art-maintenance-2": "public-art-maintenance",
  },
  post: {
    "test-post-copy-copy": "eucalypt-canopies",
    "test-post-copy-2": "yimaliko-makoro",
  },
  project: {
    "207196": "laughing-stars",
    "207304": "bamboo-exquisite-tower",
    "major-production-released-2017-2": "major-production-released-2017",
  },
};

/** Empty taxonomy archives that are not rebuilt (redirected to the portfolio). */
export const EMPTY_TERMS = {
  project_category: ["housing"],
  project_tag: ["magic-circle"],
} as const;
