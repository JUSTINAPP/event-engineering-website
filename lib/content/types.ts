/**
 * Normalised content model. Produced from WordPress/Divi by scripts/build-content.ts;
 * intended to map 1:1 onto Supabase tables later.
 */

import type { JobType } from "./job-types";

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

export type Font = "Raleway" | "Montserrat" | "Open Sans" | "Poppins" | "Karla";
export type Align = "left" | "center" | "right";

/** Typography set on a Divi module (only what differs from the theme defaults). */
export type TextStyle = {
  font?: Font;
  /** px */
  size?: number;
  weight?: number;
  /** CSS colour (hex or rgb[a]) */
  color?: string;
  align?: Align;
  /** CSS line-height, e.g. "1.8em" */
  lineHeight?: string;
};

/** Background of a section, row or slide. */
export type Background = {
  color?: string;
  image?: Img;
  /** CSS gradient drawn over the image (Divi "background gradient"). */
  gradient?: string;
  /** CSS background-position of the image, e.g. "center bottom" */
  position?: string;
};

export type Slide = { title?: string; href?: string; html?: string; image?: Img; button?: Link; background?: Background };

export type Block = (
  | {
      type: "heading";
      level: 1 | 2 | 3;
      text: string;
      subtitle?: string;
      html?: string;
      buttons?: Link[];
      /** Divi fullwidth header height, px */
      height?: number;
      /** Module background colour */
      color?: string;
      /** Custom vertical padding, px */
      padding?: Padding;
    }
  | {
      type: "html";
      html: string;
      style?: TextStyle;
      /** Styles for headings inside the html, by level. */
      headings?: Partial<Record<"h1" | "h2" | "h3" | "h4", TextStyle>>;
      /** Divi "divider" border under the text module. */
      rule?: boolean;
      /** Text sits behind the card in the same column and shows when the card is hovered. */
      behindCard?: boolean;
      /** Module width as a fraction of the column (Divi "width: 80%"). */
      width?: number;
      /** Divi "dark" text layout: text is white unless a colour is set. */
      dark?: boolean;
      /** Equal left/right module margin, px (narrows the text). */
      inset?: number;
      /** Module max-width, px (centred) */
      maxWidth?: number;
      /** Module padding/margin set in Divi, px */
      spacing?: Padding;
    }
  | { type: "image"; image: Img; href?: string }
  | { type: "gallery"; images: Img[]; layout?: "grid" | "slider" }
  | { type: "embed"; provider: "youtube" | "vimeo" | "other"; src: string; title?: string }
  | { type: "video"; src: string; poster?: string }
  | {
      type: "card";
      title?: string;
      html?: string;
      image?: Img;
      href?: string;
      /** White box with padding (Divi blurb with a background colour). */
      boxed?: boolean;
      titleStyle?: TextStyle;
      textStyle?: TextStyle;
      /**
       * Hover effect: "fade" dims the image (opacity, 0-1) and lifts the shadow;
       * "reveal" fades the image almost out to show the text behind the card;
       * "zoom" is the team cards' slight scale.
       */
      hover?: { effect: "fade" | "reveal" | "zoom"; imageOpacity?: number };
    }
  | { type: "cta"; title?: string; html?: string; button?: Link; dark?: boolean }
  | { type: "button"; link: Link }
  | { type: "quote"; html: string; author?: string; role?: string; image?: Img }
  | { type: "slider"; slides: Slide[] }
  | { type: "divider" }
  /** Projects: explicit slugs (in order) or all projects in categories. */
  | {
      type: "projects";
      title?: string;
      slugs?: string[];
      categories?: string[];
      layout?: "grid" | "carousel";
      /** px border around each image (Divi image border, white) */
      gap?: number;
    }
  | { type: "posts"; title?: string; limit?: number; layout?: "grid" | "carousel" }
  | { type: "contact-form"; fields: string[]; submitLabel: string }
  | { type: "newsletter"; text?: string }
) & { align?: Align };

export type Column = { /** fraction of the row, e.g. 0.5 */ width: number; blocks: Block[] };
export type Row = {
  columns: Column[];
  /** "wide": Divi et_pb_row_fullwidth (89% wide); "full": 100% */
  width?: "wide" | "full";
  /** Custom row width as a fraction of the page (Divi row "width: 92%"), when not 80%. */
  widthPct?: number;
  /** Divi row max-width in px, or "none"; Divi's default is 1080px. */
  maxWidth?: number | "none";
  /** Custom vertical padding, px */
  padding?: Padding;
  /** Keep the columns side by side on phones (live "dm-3-col-mob" rows). */
  mobileColumns?: boolean;
  /** Divi gutter width 1-4 (space between columns); 3 when omitted. */
  gutter?: 1 | 2 | 4;
  background?: Background;
};
/** Custom spacing in px: vertical padding plus optional horizontal padding and vertical margins. */
export type Padding = { top?: number; bottom?: number; x?: number; marginTop?: number; marginBottom?: number };

export type Section = {
  fullwidth?: boolean;
  /** Custom vertical padding, px */
  padding?: Padding;
  background?: Background;
  /**
   * "more-work": the shared Divi project grid at the bottom of project pages.
   * "popup": a Divi exit-intent popup (newsletter); not rendered inline.
   */
  role?: "more-work" | "popup";
  rows: Row[];
};

/** SEO fields (from Yoast on the WordPress site). Missing values fall back to the title, excerpt and featured image. */
export type Seo = {
  /** Full <title>, already including the site name */
  title?: string;
  description?: string;
  /** Social sharing title and description, when they differ from the above */
  ogTitle?: string;
  ogDescription?: string;
  /** Social sharing image URL and size */
  image?: string;
  imageWidth?: number;
  imageHeight?: number;
  /** Keep out of search results and the sitemap */
  noindex?: boolean;
};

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

export type Term = { id: number; slug: string; name: string; description: string; count: number; path: string; seo?: Seo };

export type Taxonomies = {
  projectCategories: Term[];
  projectTags: Term[];
  newsCategories: Term[];
};

/** A page as linked from menus and listings (services, team). */
export type PageLink = Pick<Page, "id" | "slug" | "path" | "title" | "excerpt" | "featuredImage">;

/** Lightweight project/post info for grids and lists. */
export type Summary = Pick<Base, "id" | "slug" | "path" | "title" | "date" | "featuredImage" | "excerpt"> & {
  categories: string[];
};

/** A project summary plus what grids filter by. The JSON source has no job details. */
export type ProjectSummary = Summary & { tags: string[]; client?: string; location?: string; types?: JobType[] };
