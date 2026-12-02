/**
 * Convert Divi content that WordPress already rendered to HTML
 * (div.et_pb_section > .et_pb_row > .et_pb_column > .et_pb_module) into Sections.
 */
import * as cheerio from "cheerio";
import type { Cheerio, CheerioAPI } from "cheerio";
import type { AnyNode, Element } from "domhandler";
import type { Block, Img, Link, Row, Section } from "../../lib/content/types";
import { cleanHtml, rewriteHref, toEmbed, type LinkContext } from "./clean-html";

export type ConvertContext = LinkContext & {
  /** project path on the WordPress site -> new project slug */
  projectSlugByWpPath: Map<string, string>;
  unknownModules: Map<string, number>;
};

const MORE_WORK = /more work from event engineering/i;

export function convertRenderedDivi(html: string, ctx: ConvertContext): Section[] {
  const $ = cheerio.load(html, null, false);
  const sections: Section[] = [];
  const top = $(".et_pb_section").filter((_, el) => $(el).parents(".et_pb_section").length === 0);
  if (!top.length) {
    // Plain WordPress content (no builder)
    const clean = cleanHtml(html, ctx);
    return clean ? [{ rows: [{ columns: [{ width: 1, blocks: [{ type: "html", html: clean }] }] }] }] : [];
  }
  top.each((_, sec) => {
    const s = $(sec);
    const section: Section = { rows: [] };
    if (s.hasClass("et_pb_fullwidth_section")) section.fullwidth = true;
    if (MORE_WORK.test(s.find(".et_pb_module_header").first().text())) section.role = "more-work";
    if (s.hasClass("popup")) section.role = "popup"; // Divi Areas exit-intent popup, not inline content
    const rows = s.find(".et_pb_row").filter((_, el) => $(el).parents(".et_pb_row").length === 0);
    if (rows.length) {
      rows.each((_, r) => {
        const row: Row = { columns: [] };
        $(r)
          .children(".et_pb_column")
          .each((_, c) => {
            const blocks = modulesIn($, $(c)).flatMap((m) => convertModule($, m, ctx));
            row.columns.push({ width: columnWidth($(c).attr("class") ?? ""), blocks });
          });
        if (row.columns.some((c) => c.blocks.length)) section.rows.push(row);
      });
    } else {
      const blocks = modulesIn($, s).flatMap((m) => convertModule($, m, ctx));
      if (blocks.length) section.rows.push({ columns: [{ width: 1, blocks }] });
    }
    if (section.rows.length) sections.push(section);
  });
  return sections;
}

function modulesIn($: CheerioAPI, scope: Cheerio<AnyNode>): Cheerio<Element>[] {
  const out: Cheerio<Element>[] = [];
  scope.find(".et_pb_module").each((_, el) => {
    const m = $(el);
    // only outermost modules within this scope
    if (m.parents(".et_pb_module").filter((_, p) => scope.find(p).length > 0).length === 0) out.push(m);
  });
  return out;
}

export function columnWidth(cls: string): number {
  const m = cls.match(/et_pb_column_(\d)_(\d)/) ?? cls.match(/^(\d)_(\d)$/);
  return m ? Number(m[1]) / Number(m[2]) : 1;
}

// Order matters: galleries also carry et_pb_slider, fullwidth modules carry their base name.
const MODULE_TYPES = [
  "fullwidth_header", "fullwidth_slider", "fullwidth_portfolio", "fullwidth_image", "fullwidth_code",
  "filterable_portfolio", "portfolio", "contact_form", "signup", "social_media_follow",
  "gallery", "slider", "video", "code", "blurb", "button", "promo", "testimonial", "blog",
  "divider", "heading", "image", "text",
];
const ALIASES: [RegExp, string][] = [
  [/^et_pb_button_module_wrapper$/, "button"],
  [/^et_pb_contact_form_container$/, "contact_form"],
  [/^et_pb_divider_\d+$|^et_pb_space$/, "divider"],
  [/^et_pb_newsletter$/, "signup"],
  [/^et_pb_blog_\d+$|^et_pb_posts$/, "blog"],
  [/^lwp_post_carousel$/, "post_carousel"], // "What's on" carousel plugin on the home page
];

function moduleType(m: Cheerio<Element>): string {
  const classes = (m.attr("class") ?? "").split(/\s+/);
  const known = MODULE_TYPES.find((t) => classes.includes(`et_pb_${t}`));
  if (known) return known;
  for (const [re, t] of ALIASES) if (classes.some((c) => re.test(c))) return t;
  return classes.find((c) => c.startsWith("et_pb_") && c !== "et_pb_module") ?? "unknown";
}

function img($: CheerioAPI, el: Cheerio<AnyNode>, ctx: ConvertContext): Img | undefined {
  const i = el.is("img") ? el : el.find("img").first();
  const src = i.attr("src");
  if (!src) return undefined;
  const id = Number((i.attr("class") ?? "").match(/wp-image-(\d+)/)?.[1]) || undefined;
  return ctx.media.image({ id, url: src, alt: i.attr("alt") });
}

function links($: CheerioAPI, el: Cheerio<AnyNode>, ctx: ConvertContext): Link[] {
  return el
    .find("a.et_pb_button, a.et_pb_more_button")
    .toArray()
    .map((a) => ({ label: $(a).text().trim(), href: rewriteHref($(a).attr("href") ?? "#", ctx) }))
    .filter((l) => l.label);
}

function inner($: CheerioAPI, el: Cheerio<AnyNode>, sel: string, ctx: ConvertContext): string | undefined {
  const h = el.find(sel).first().html();
  const clean = h ? cleanHtml(h, ctx) : "";
  return clean || undefined;
}

function convertModule($: CheerioAPI, m: Cheerio<Element>, ctx: ConvertContext): Block[] {
  const t = moduleType(m);
  switch (t) {
    case "text": {
      const html = inner($, m, ".et_pb_text_inner", ctx);
      return html ? [{ type: "html", html }] : [];
    }
    case "heading": {
      const h = m.find("h1,h2,h3,h4,h5,h6").first();
      const level = Math.min(3, Number(h.prop("tagName")?.slice(1)) || 2) as 1 | 2 | 3;
      return h.text().trim() ? [{ type: "heading", level, text: h.text().trim() }] : [];
    }
    case "fullwidth_header": {
      const text = m.find(".et_pb_module_header").first().text().trim();
      if (!text) return [];
      return [{
        type: "heading",
        level: 1,
        text,
        subtitle: m.find(".et_pb_fullwidth_header_subhead").first().text().trim() || undefined,
        html: inner($, m, ".et_pb_header_content_wrapper", ctx),
        buttons: links($, m, ctx),
      }];
    }
    case "image":
    case "fullwidth_image": {
      const image = img($, m, ctx);
      const a = m.find("a").first().attr("href");
      return image ? [{ type: "image", image, href: a && !a.includes("/wp-content/") ? rewriteHref(a, ctx) : undefined }] : [];
    }
    case "gallery": {
      const images = m.find(".et_pb_gallery_image").toArray().map((g) => img($, $(g), ctx)).filter((x): x is Img => !!x);
      return images.length ? [{ type: "gallery", images }] : [];
    }
    case "video":
    case "code":
    case "fullwidth_code": {
      const out: Block[] = [];
      m.find("iframe").each((_, f) => {
        const src = $(f).attr("src") ?? $(f).attr("data-src") ?? "";
        const e = toEmbed(src);
        if (e) out.push({ type: "embed", ...e, title: $(f).attr("title") });
      });
      m.find("video source, video[src]").each((_, v) => {
        const src = $(v).attr("src");
        if (src) out.push({ type: "video", src });
      });
      if (!out.length && t !== "video") {
        const html = inner($, m, ".et_pb_code_inner", ctx);
        if (html) out.push({ type: "html", html });
      }
      return dedupe(out);
    }
    case "blurb": {
      const header = m.find(".et_pb_module_header").first();
      const href = header.find("a").attr("href") ?? m.find(".et_pb_main_blurb_image a").attr("href");
      return [{
        type: "card",
        title: header.text().trim() || undefined,
        html: inner($, m, ".et_pb_blurb_description", ctx),
        image: img($, m.find(".et_pb_main_blurb_image"), ctx),
        href: href ? rewriteHref(href, ctx) : undefined,
      }];
    }
    case "button": {
      const [link] = links($, m, ctx);
      return link ? [{ type: "button", link }] : [];
    }
    case "promo":
      return [{
        type: "cta",
        title: m.find(".et_pb_module_header").first().text().trim() || undefined,
        html: inner($, m, ".et_pb_promo_description > div, .et_pb_promo_description", ctx),
        button: links($, m, ctx)[0],
      }];
    case "testimonial":
      return [{
        type: "quote",
        html: inner($, m, ".et_pb_testimonial_content, .et_pb_testimonial_description_inner", ctx) ?? "",
        author: m.find(".et_pb_testimonial_author").text().trim() || undefined,
        role: m.find(".et_pb_testimonial_position").text().trim() || undefined,
        image: img($, m.find(".et_pb_testimonial_portrait"), ctx),
      }];
    case "slider":
    case "fullwidth_slider":
      return [{
        type: "slider",
        slides: m.find(".et_pb_slide").toArray().map((s) => ({
          title: $(s).find(".et_pb_slide_title").text().trim() || undefined,
          html: inner($, $(s), ".et_pb_slide_content", ctx),
          image: img($, $(s).find(".et_pb_slide_image"), ctx),
          button: links($, $(s), ctx)[0],
        })),
      }];
    case "portfolio":
    case "fullwidth_portfolio":
    case "filterable_portfolio": {
      const slugs = m
        .find(".et_pb_portfolio_item a[href]")
        .toArray()
        .map((a) => ctx.projectSlugByWpPath.get(wpPathOf($(a).attr("href")!)))
        .filter((s): s is string => !!s);
      const title = m.find(".et_pb_portfolio_title").first().text().trim() || undefined;
      return [{ type: "projects", title, slugs: [...new Set(slugs)] }];
    }
    case "blog":
      return [{ type: "posts" }];
    case "post_carousel":
      return [{ type: "posts", limit: 3 }];
    case "divider":
      return [{ type: "divider" }];
    case "contact_form": {
      const fields = m.find("input[placeholder], textarea[placeholder]").toArray().map((f) => $(f).attr("placeholder")!.trim());
      return [{ type: "contact-form", fields, submitLabel: m.find("button").first().text().trim() || "Send" }];
    }
    case "signup":
      return [{ type: "newsletter", text: m.find(".et_pb_newsletter_description").text().trim() || undefined }];
    case "social_media_follow":
      return [];
    default: {
      ctx.unknownModules.set(t, (ctx.unknownModules.get(t) ?? 0) + 1);
      const html = cleanHtml(m.html() ?? "", ctx);
      return html ? [{ type: "html", html }] : [];
    }
  }
}

function dedupe(blocks: Block[]): Block[] {
  const seen = new Set<string>();
  return blocks.filter((b) => {
    const k = JSON.stringify(b);
    return seen.has(k) ? false : (seen.add(k), true);
  });
}

export function wpPathOf(href: string): string {
  try {
    return (new URL(href, "https://www.eventengineering.com.au").pathname.replace(/\/+$/, "") + "/").toLowerCase();
  } catch {
    return href;
  }
}
