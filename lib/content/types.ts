/**
 * Normalised content model. Produced from WordPress/Divi by scripts/build-content.ts;
 * intended to map 1:1 onto Supabase tables later.
 */

export type Img = {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  /** WordPress-generated sizes, as an HTML srcset string. */
  srcSet?: string;
  mediaId?: number;
};

export type Link = { label: string; href: string };

export type Block =
  | { type: "heading"; level: 1 | 2 | 3; text: string; subtitle?: string; html?: string; buttons?: Link[] }
  | { type: "html"; html: string }
  | { type: "image"; image: Img; href?: string }
  | { type: "gallery"; images: Img[] }
  | { type: "embed"; provider: "youtube" | "vimeo" | "other"; src: string; title?: string }
  | { type: "video"; src: string; poster?: string }
  | { type: "card"; title?: string; html?: string; image?: Img; href?: string }
  | { type: "cta"; title?: string; html?: string; button?: Link }
  | { type: "button"; link: Link }
  | { type: "quote"; html: string; author?: string; role?: string; image?: Img }
  | { type: "slider"; slides: { title?: string; html?: string; image?: Img; button?: Link }[] }
  | { type: "divider" }
  /** A grid of projects: explicit slugs (in order) or all projects in categories. */
  | { type: "projects"; title?: string; slugs?: string[]; categories?: string[] }
  | { type: "posts"; title?: string; limit?: number }
  | { type: "contact-form"; fields: string[]; submitLabel: string }
  | { type: "newsletter"; text?: string };

export type Column = { /** fraction of the row, e.g. 0.5 */ width: number; blocks: Block[] };
export type Row = { columns: Column[] };
export type Section = {
  fullwidth?: boolean;
  background?: Img;
  /**
   * "more-work": the shared Divi project grid at the bottom of project pages.
   * "popup": a Divi exit-intent popup (newsletter); not rendered inline.
   */
  role?: "more-work" | "popup";
  rows: Row[];
};

export type Seo = { title?: string; description?: string; image?: string };

type Base = {
  id: number;
  slug: string;
  /** New path on this site, with trailing slash. */
  path: string;
  /** Path on the WordPress site. */
  wpPath: string;
  title: string;
  date: string;
  modified: string;
  featuredImage?: Img;
  seo: Seo;
  sections: Section[];
  /** Plain-text summary for cards and meta fallbacks. */
  excerpt: string;
};

export type Page = Base & { kind: "page" | "service" | "team"; parentId?: number };
export type Project = Base & { categories: string[]; tags: string[] };
export type Post = Base & { categories: string[] };

export type Term = { id: number; slug: string; name: string; description: string; count: number; path: string };

export type Taxonomies = {
  projectCategories: Term[];
  projectTags: Term[];
  newsCategories: Term[];
};

/** Lightweight project/post info for grids and lists. */
export type Summary = Pick<Base, "id" | "slug" | "path" | "title" | "date" | "featuredImage" | "excerpt"> & {
  categories: string[];
};
