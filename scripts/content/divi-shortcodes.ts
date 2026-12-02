/**
 * Convert raw Divi shortcodes (as returned by the REST API when Divi did not
 * render them, with WordPress "texturized" quotes) into Sections.
 */
import { decodeHTML } from "entities";
import type { Block, Img, Row, Section } from "../../lib/content/types";
import { cleanHtml, rewriteHref, toEmbed } from "./clean-html";
import { columnWidth, type ConvertContext } from "./divi-html";

type Node = { tag: string; attrs: Record<string, string>; children: Node[]; content: string };

const QUOTES = /&#8220;|&#8221;|&#8243;|&#8242;|&quot;|[“”″]/g;

export function isShortcodeContent(html: string) {
  return /\[et_pb_section/.test(html);
}

function parse(raw: string): Node {
  // Normalise texturized quotes inside shortcode brackets only (prose keeps its curly quotes).
  const src = raw.replace(/\[[^[\]]*\]/g, (sc) => sc.replace(QUOTES, '"'));
  const root: Node = { tag: "root", attrs: {}, children: [], content: "" };
  const stack: Node[] = [root];
  const re = /\[(\/)?(et_pb_\w+)((?:\s+[\w-]+="[^"]*")*)\s*(\/)?\]/g;
  let last = 0;
  for (let m: RegExpExecArray | null; (m = re.exec(src)); ) {
    stack[stack.length - 1].content += src.slice(last, m.index);
    last = re.lastIndex;
    const [, close, tag, attrStr, selfClose] = m;
    if (close) {
      const i = stack.map((n) => n.tag).lastIndexOf(tag);
      if (i > 0) stack.length = i;
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const a of attrStr.matchAll(/([\w-]+)="([^"]*)"/g)) attrs[a[1]] = decodeAttr(a[2]);
    const node: Node = { tag, attrs, children: [], content: "" };
    stack[stack.length - 1].children.push(node);
    if (!selfClose) stack.push(node);
  }
  return root;
}

function decodeAttr(v: string) {
  // Divi encodes [ ] " in attributes as %91 %93 %22
  return decodeHTML(v.replace(/%91/g, "[").replace(/%93/g, "]").replace(/%22/g, '"'));
}

export function convertShortcodeDivi(raw: string, ctx: ConvertContext, categorySlugById: Map<number, string>): Section[] {
  const root = parse(raw);
  const sections: Section[] = [];
  for (const sec of root.children.filter((n) => n.tag === "et_pb_section")) {
    const section: Section = { rows: [] };
    if (sec.attrs.fullwidth === "on") section.fullwidth = true;
    if (sec.attrs.global_module === "206109") section.role = "more-work";
    if (sec.attrs.background_image) section.background = ctx.media.image({ url: sec.attrs.background_image });
    const rows = sec.children.filter((n) => n.tag === "et_pb_row" || n.tag === "et_pb_row_inner");
    const convert = (n: Node) => convertModule(n, ctx, categorySlugById);
    if (rows.length) {
      for (const r of rows) {
        const row: Row = { columns: [] };
        for (const c of r.children.filter((n) => n.tag.startsWith("et_pb_column"))) {
          const mods = c.children.flatMap((n) => (n.tag === "et_pb_row_inner" ? n.children.flatMap((cc) => cc.children) : [n]));
          row.columns.push({ width: columnWidth(c.attrs.type ?? "4_4"), blocks: mods.flatMap(convert) });
        }
        if (row.columns.some((c) => c.blocks.length)) section.rows.push(row);
      }
    } else {
      const blocks = sec.children.flatMap(convert);
      if (blocks.length) section.rows.push({ columns: [{ width: 1, blocks }] });
    }
    if (section.rows.some((r) => r.columns.some((c) => c.blocks.some((b) => b.type === "heading" && /more work from/i.test(b.text))))) {
      section.role = "more-work";
    }
    if (section.rows.length) sections.push(section);
  }
  return sections;
}

function html(n: Node, ctx: ConvertContext) {
  return cleanHtml(n.content, ctx) || undefined;
}

function image(url: string | undefined, alt: string | undefined, ctx: ConvertContext): Img | undefined {
  return url ? ctx.media.image({ url, alt }) : undefined;
}

function link(label: string | undefined, href: string | undefined, ctx: ConvertContext) {
  return label?.trim() && href ? { label: label.trim(), href: rewriteHref(href, ctx) } : undefined;
}

function convertModule(n: Node, ctx: ConvertContext, categorySlugById: Map<number, string>): Block[] {
  const a = n.attrs;
  switch (n.tag.replace(/^et_pb_/, "")) {
    case "text": {
      const h = html(n, ctx);
      return h ? [{ type: "html", html: h }] : [];
    }
    case "heading":
      return a.title ? [{ type: "heading", level: 2, text: a.title }] : [];
    case "fullwidth_header": {
      const buttons = [link(a.button_one_text, a.button_one_url, ctx), link(a.button_two_text, a.button_two_url, ctx)].filter(
        (l): l is NonNullable<typeof l> => !!l,
      );
      return a.title ? [{ type: "heading", level: 1, text: a.title, subtitle: a.subhead || undefined, html: html(n, ctx), buttons }] : [];
    }
    case "image":
    case "fullwidth_image": {
      const img = image(a.src, a.alt || a.title_text, ctx);
      return img ? [{ type: "image", image: img, href: a.url ? rewriteHref(a.url, ctx) : undefined }] : [];
    }
    case "gallery": {
      const images = (a.gallery_ids ?? "")
        .split(",")
        .map((id) => ctx.media.image({ id: Number(id.trim()) }))
        .filter((x): x is Img => !!x);
      return images.length ? [{ type: "gallery", images }] : [];
    }
    case "video": {
      const e = a.src ? toEmbed(a.src) : null;
      if (e) return [{ type: "embed", ...e }];
      return a.src ? [{ type: "video", src: a.src, poster: a.image_src || undefined }] : [];
    }
    case "code": {
      const src = n.content.match(/<iframe[^>]+src=["']([^"']+)/)?.[1];
      const e = src ? toEmbed(src) : null;
      if (e) return [{ type: "embed", ...e }];
      const h = html(n, ctx);
      return h ? [{ type: "html", html: h }] : [];
    }
    case "blurb":
      return [{
        type: "card",
        title: a.title || undefined,
        html: html(n, ctx),
        image: image(a.image, a.alt, ctx),
        href: a.url || a.link_option_url ? rewriteHref(a.url || a.link_option_url, ctx) : undefined,
      }];
    case "button": {
      const l = link(a.button_text, a.button_url, ctx);
      return l ? [{ type: "button", link: l }] : [];
    }
    case "cta":
      return [{ type: "cta", title: a.title || undefined, html: html(n, ctx), button: link(a.button_text, a.button_url, ctx) }];
    case "testimonial":
      return [{
        type: "quote",
        html: html(n, ctx) ?? "",
        author: a.author || undefined,
        role: [a.job_title, a.company_name].filter(Boolean).join(", ") || undefined,
        image: image(a.portrait_url, a.author, ctx),
      }];
    case "slider":
    case "fullwidth_slider":
      return [{
        type: "slider",
        slides: n.children.map((s) => ({
          title: s.attrs.heading || undefined,
          html: html(s, ctx),
          image: image(s.attrs.image || s.attrs.background_image, s.attrs.image_alt, ctx),
          button: link(s.attrs.button_text, s.attrs.button_link, ctx),
        })),
      }];
    case "portfolio":
    case "fullwidth_portfolio":
    case "filterable_portfolio": {
      const categories = (a.include_categories ?? "")
        .split(",")
        .map((id) => categorySlugById.get(Number(id)))
        .filter((s): s is string => !!s);
      return [{ type: "projects", title: a.title || undefined, categories: categories.length ? categories : undefined }];
    }
    case "blog":
      return [{ type: "posts" }];
    case "divider":
      return [{ type: "divider" }];
    case "contact_form":
      return [{
        type: "contact-form",
        fields: n.children.map((f) => f.attrs.field_title).filter(Boolean),
        submitLabel: a.submit_button_text || "Send",
      }];
    case "signup":
      return [{ type: "newsletter", text: html(n, ctx) }];
    case "social_media_follow":
      return [];
    default: {
      ctx.unknownModules.set(n.tag, (ctx.unknownModules.get(n.tag) ?? 0) + 1);
      const h = html(n, ctx);
      return h ? [{ type: "html", html: h }] : [];
    }
  }
}
