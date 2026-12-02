import sanitizeHtml from "sanitize-html";
import { resolveRedirect } from "../../lib/redirects";
import { absolute, type MediaLibrary } from "./media";

const SITE_HOST = /^(?:https?:)?\/\/(?:www\.)?eventengineering\.com\.au/i;

export type LinkContext = {
  /** WordPress path (lowercase, trailing slash) -> new path */
  paths: Map<string, string>;
  media: MediaLibrary;
};

/** Rewrite a link so internal links point at the new site's paths. */
export function rewriteHref(href: string, ctx: LinkContext): string {
  let h = href.trim().replace(/&amp;/g, "&");
  // Gmail "safe redirect" wrappers
  const g = h.match(/^https?:\/\/(?:www\.)?google\.com\/url\?q=([^&]+)/);
  if (g) h = decodeURIComponent(g[1]);
  if (!SITE_HOST.test(h) && !h.startsWith("/")) return h;
  if (h.startsWith("//") && !SITE_HOST.test(h)) return h;
  const url = new URL(h.replace(SITE_HOST, ""), "https://x.invalid");
  if (url.pathname.startsWith("/wp-content/")) return absolute(url.pathname + url.search);
  const key = (url.pathname.replace(/\/+$/, "") + "/").toLowerCase();
  const mapped = ctx.paths.get(key) ?? resolveRedirect(url.pathname) ?? key;
  return mapped + url.search + url.hash;
}

const OK_IFRAME_HOSTS = ["www.youtube.com", "www.youtube-nocookie.com", "player.vimeo.com", "www.google.com"];

/** Reduce Divi/WordPress HTML to a small, clean subset. */
export function cleanHtml(dirty: string, ctx: LinkContext): string {
  const out = sanitizeHtml(dirty, {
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
    allowedStyles: {
      "*": {
        "text-align": [/^(left|right|center|justify)$/],
        color: [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d\s.,%]+\)$/i],
      },
    },
    allowedIframeHostnames: OK_IFRAME_HOSTS,
    allowedSchemes: ["http", "https", "mailto", "tel"],
    transformTags: {
      b: "strong",
      i: "em",
      a: (tag, attribs) => {
        const href = attribs.href ? rewriteHref(attribs.href, ctx) : undefined;
        const external = !!href && /^https?:/.test(href) && !href.includes("/wp-content/");
        return {
          tagName: "a",
          attribs: {
            ...(href ? { href } : {}),
            ...(external || attribs.target === "_blank" ? { target: "_blank", rel: "noopener noreferrer" } : {}),
          },
        };
      },
      img: (tag, attribs) => {
        const img = ctx.media.image({ url: attribs.src, alt: attribs.alt });
        if (!img) return { tagName: "img", attribs: {} };
        return {
          tagName: "img",
          attribs: {
            src: img.src,
            alt: img.alt,
            ...(img.width ? { width: String(img.width), height: String(img.height) } : {}),
            ...(img.srcSet ? { srcset: img.srcSet, sizes: "(min-width: 960px) 960px, 100vw" } : {}),
            loading: "lazy",
            decoding: "async",
          },
        };
      },
      iframe: (tag, attribs) => ({ tagName: "iframe", attribs: { ...attribs, loading: "lazy" } }),
    },
    exclusiveFilter: (frame) =>
      (frame.tag === "img" && !frame.attribs.src) ||
      (["p", "strong", "em", "span", "h2", "h3", "h4", "h5", "h6"].includes(frame.tag) &&
        !frame.text.replace(/[\s ]/g, "") &&
        !frame.mediaChildren?.length &&
        // Keep <p>&nbsp;</p>: authors use it as vertical spacing, as the live site shows.
        !(frame.tag === "p" && frame.text.includes(" "))),
  });
  return wrapLooseText(out)
    .replace(/(<br\s*\/?>\s*){2,}/g, "<br />")
    // Drop empty paragraphs, but keep <p>&nbsp;</p> spacers (the live site shows them as gaps)
    .replace(/<p>([ \t\r\n]|<br \/>)*<\/p>/g, "")
    // Collapse whitespace but keep non-breaking spaces (they hold the spacer paragraphs open)
    .replace(/[ \t\r\n]+/g, " ")
    .trim();
}

const BLOCK_TAG = /<(p|h[1-6]|ul|ol|blockquote|table|figure|hr|iframe|img)\b/;

/** Divi text often starts with inline content and no <p>; wrap it. */
function wrapLooseText(html: string): string {
  const t = html.trim();
  if (!t || /^<(p|h[1-6]|ul|ol|blockquote|table|figure|hr|iframe)\b/.test(t)) return t;
  const i = t.search(BLOCK_TAG);
  if (i === -1) return `<p>${t}</p>`;
  return `<p>${t.slice(0, i).trim()}</p>${t.slice(i)}`;
}

export function plainText(html: string): string {
  return sanitizeHtml(html.replace(/<\/(p|h\d|li|div)>|<br\s*\/?>/g, " "), { allowedTags: [], allowedAttributes: {} })
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&[a-z]+;/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function excerpt(text: string, max = 180): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.\s-]+$/, "") + "…";
}

/** YouTube/Vimeo page URL -> embeddable URL. */
export function toEmbed(url: string): { provider: "youtube" | "vimeo" | "other"; src: string } | null {
  const u = absolute(url.trim());
  const yt = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
  if (yt) return { provider: "youtube", src: `https://www.youtube-nocookie.com/embed/${yt[1]}` };
  const vm = u.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) return { provider: "vimeo", src: `https://player.vimeo.com/video/${vm[1]}` };
  return null;
}
