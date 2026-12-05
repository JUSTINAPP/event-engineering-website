/**
 * What the HTML on a page may contain. `npm run content` cleans pages from the old website down
 * to this (scripts/content/clean-html.ts), and safeHtml() checks again whenever a page is shown,
 * because jobs saved straight to the database never went through that step.
 */
import sanitizeHtml from "sanitize-html";

export const IFRAME_HOSTS = ["www.youtube.com", "www.youtube-nocookie.com", "player.vimeo.com", "www.google.com"];

/** Inline styles authors use: centring and colouring text. */
export const STYLES: Record<string, RegExp[]> = {
  "text-align": [/^(left|right|center|justify)$/],
  color: [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d\s.,%]+\)$/i],
};

export const SAFE_HTML = {
  allowedTags: [
    "p", "br", "strong", "em", "u", "a", "ul", "ol", "li",
    "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "hr", "sup", "sub",
    "table", "thead", "tbody", "tr", "th", "td", "img", "figure", "figcaption", "iframe", "span",
  ],
  allowedAttributes: {
    // Authors centre and colour text inline in Divi; keep only those two properties.
    ...Object.fromEntries(["p", "h1", "h2", "h3", "h4", "h5", "h6", "span", "li"].map((t) => [t, ["style"]])),
    a: ["href", "target", "rel"],
    img: ["src", "alt", "width", "height", "srcset", "sizes", "loading", "decoding"],
    iframe: ["src", "title", "allow", "allowfullscreen", "loading"],
    th: ["colspan", "rowspan"],
    td: ["colspan", "rowspan"],
  },
  allowedIframeHostnames: IFRAME_HOSTS,
  allowedSchemes: ["http", "https", "mailto", "tel"],
} satisfies sanitizeHtml.IOptions;

/**
 * Only the allowed styles, written as sanitize-html writes them ("text-align:center;color:#fff").
 * sanitize-html's own check uses PostCSS, which makes a random id each time, and Next.js won't
 * prerender a page that does that.
 */
function allowedStyle(style: string): string {
  return style
    .split(";")
    .flatMap((declaration) => {
      const at = declaration.indexOf(":");
      if (at < 0) return [];
      const prop = declaration.slice(0, at).trim();
      const [, value, important] = /^(.*?)\s*(!important)?$/i.exec(declaration.slice(at + 1).trim())!;
      return STYLES[prop]?.some((ok) => ok.test(value)) ? [`${prop}:${value}${important ? " !important" : ""}`] : [];
    })
    .join(";");
}

const SHOWN = {
  ...SAFE_HTML,
  parseStyleAttributes: false,
  transformTags: {
    "*": (tagName: string, attribs: sanitizeHtml.Attributes) => {
      const { style, ...rest } = attribs;
      const kept = style ? allowedStyle(style) : "";
      return { tagName, attribs: kept ? { ...rest, style: kept } : rest };
    },
  },
} satisfies sanitizeHtml.IOptions;

/** HTML that's safe to put on a page: no scripts, event handlers or javascript: links. */
export const safeHtml = (html: string) => sanitizeHtml(html, SHOWN);
