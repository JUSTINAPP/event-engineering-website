/**
 * Convert Divi content that WordPress already rendered to HTML
 * (div.et_pb_section > .et_pb_row > .et_pb_column > .et_pb_module) into Sections.
 */
import * as cheerio from "cheerio";
import type { Cheerio, CheerioAPI } from "cheerio";
import type { AnyNode, Element } from "domhandler";
import type { Align, Block, Img, Link, Row, Section } from "../../lib/content/types";
import { cleanHtml, rewriteHref, toEmbed, type LinkContext } from "./clean-html";
import { background, cardStyle, htmlStyle, numbering, padding, rowMaxWidth, type Numbering, type RawStyles } from "./divi-styles";

export type ConvertContext = LinkContext & {
  /** project path on the WordPress site -> new project slug */
  projectSlugByWpPath: Map<string, string>;
  unknownModules: Map<string, number>;
  /** Live Divi module styles for the item being converted (data/wordpress-export/divi-styles.json). */
  rawStyles?: RawStyles;
};

const STYLED = ["section", "row", "slide", "text", "blurb", "fullwidth_portfolio"] as const;

/** Divi module number from a class list, e.g. et_pb_text_3 -> 3. */
function moduleNumber(cls: string | undefined, kind: string): number | undefined {
  const m = (cls ?? "").match(new RegExp(`(?:^|\\s)et_pb_${kind}_(\\d+)(?=\\s|$)`));
  return m ? Number(m[1]) : undefined;
}

function alignOf(cls: string | undefined): Align | undefined {
  return (cls ?? "").match(/et_pb_(?:text|button)_align(?:ment)?_(center|right)/)?.[1] as Align | undefined;
}

const MORE_WORK = /more work from event engineering/i;

export function convertRenderedDivi(html: string, baseCtx: ConvertContext): Section[] {
  const $ = cheerio.load(html, null, false);
  // The REST API renders every page in one request, so module numbers continue
  // across pages; the live page numbers from 0. Offset by this page's first number.
  const offsets: Record<string, number> = {};
  for (const kind of STYLED) {
    const nums = $(`[class*="et_pb_${kind}_"]`).toArray().map((el) => moduleNumber($(el).attr("class"), kind)).filter((n): n is number => n !== undefined);
    if (nums.length) offsets[kind] = Math.min(...nums);
  }
  const styles = numbering(baseCtx.rawStyles, offsets);
  const ctx: Ctx = { ...baseCtx, styles };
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
    const parallax = s.find(".et_parallax_bg").filter((_, el) => $(el).closest(".et_pb_section").is(s)).first().attr("style");
    const parallaxUrl = parallax?.match(/url\(["']?([^"')]+)["']?\)/)?.[1];
    const sn = moduleNumber(s.attr("class"), "section");
    section.background = background(sn === undefined ? undefined : styles("section", sn)?.self, ctx.media, parallaxUrl);
    section.padding = padding(sn === undefined ? undefined : styles("section", sn)?.self);
    if (MORE_WORK.test(s.find(".et_pb_module_header").first().text())) section.role = "more-work";
    if (s.hasClass("popup")) section.role = "popup"; // Divi Areas exit-intent popup, not inline content
    const rows = s.find(".et_pb_row").filter((_, el) => $(el).parents(".et_pb_row").length === 0);
    if (rows.length) {
      rows.each((_, r) => {
        const row: Row = { columns: [] };
        const rn = moduleNumber($(r).attr("class"), "row");
        if ($(r).hasClass("et_pb_row_fullwidth")) row.width = "wide";
        if ($(r).hasClass("dm-3-col-mob")) row.mobileColumns = true;
        const gutter = Number(($(r).attr("class") ?? "").match(/et_pb_gutters(\d)/)?.[1]);
        if (gutter === 1 || gutter === 2 || gutter === 4) row.gutter = gutter;
        const rw = rn === undefined ? undefined : styles("row", rn)?.self?.width;
        if (rw === "100%") row.width = "full";
        else if (rw && /^\d+(\.\d+)?%$/.test(rw) && rw !== "80%") row.widthPct = parseFloat(rw) / 100;
        const rmax = rowMaxWidth(rn === undefined ? undefined : styles("row", rn)?.self?.["max-width"]);
        if (rmax !== undefined && row.width !== "full") row.maxWidth = rmax;
        const rpad = padding(rn === undefined ? undefined : styles("row", rn)?.self);
        if (rpad) row.padding = rpad;
        const rbg = rn === undefined ? undefined : background(styles("row", rn)?.self, ctx.media);
        if (rbg) row.background = rbg;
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

type Ctx = ConvertContext & { styles: Numbering };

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

function img($: CheerioAPI, el: Cheerio<AnyNode>, ctx: Ctx): Img | undefined {
  const i = el.is("img") ? el : el.find("img").first();
  const src = i.attr("src");
  if (!src) return undefined;
  const id = Number((i.attr("class") ?? "").match(/wp-image-(\d+)/)?.[1]) || undefined;
  return ctx.media.image({ id, url: src, alt: i.attr("alt") });
}

function links($: CheerioAPI, el: Cheerio<AnyNode>, ctx: Ctx): Link[] {
  return el
    .find("a.et_pb_button, a.et_pb_more_button")
    .toArray()
    .map((a) => ({ label: $(a).text().trim(), href: rewriteHref($(a).attr("href") ?? "#", ctx) }))
    .filter((l) => l.label);
}

function inner($: CheerioAPI, el: Cheerio<AnyNode>, sel: string, ctx: Ctx): string | undefined {
  const h = el.find(sel).first().html();
  const clean = h ? cleanHtml(h, ctx) : "";
  return clean || undefined;
}

function convertModule($: CheerioAPI, m: Cheerio<Element>, ctx: Ctx): Block[] {
  const blocks = convertModuleInner($, m, ctx);
  const align = alignOf(m.attr("class"));
  return align ? blocks.map((b) => ({ ...b, align: b.align ?? align })) : blocks;
}

function convertModuleInner($: CheerioAPI, m: Cheerio<Element>, ctx: Ctx): Block[] {
  const t = moduleType(m);
  const cls = m.attr("class");
  switch (t) {
    case "text": {
      const html = inner($, m, ".et_pb_text_inner", ctx);
      const n = moduleNumber(cls, "text");
      const dark = m.hasClass("et_pb_bg_layout_dark") || undefined;
      return html ? [{ type: "html", html, dark, ...htmlStyle(n === undefined ? undefined : ctx.styles("text", n)) }] : [];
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
      const layout = m.hasClass("et_pb_gallery_fullwidth") ? ("slider" as const) : ("grid" as const);
      return images.length ? [{ type: "gallery", images, layout }] : [];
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
      const n = moduleNumber(cls, "blurb");
      return [{
        type: "card",
        title: header.text().trim() || undefined,
        html: inner($, m, ".et_pb_blurb_description", ctx),
        image: img($, m.find(".et_pb_main_blurb_image"), ctx),
        href: href ? rewriteHref(href, ctx) : undefined,
        ...cardStyle(n === undefined ? undefined : ctx.styles("blurb", n)),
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
        slides: m.find(".et_pb_slide").toArray().map((s) => {
          const n = moduleNumber($(s).attr("class"), "slide");
          const href = $(s).find(".et_pb_slide_title a").attr("href");
          return {
            title: $(s).find(".et_pb_slide_title").text().trim() || undefined,
            href: href ? rewriteHref(href, ctx) : undefined,
            html: inner($, $(s), ".et_pb_slide_content", ctx),
            image: img($, $(s).find(".et_pb_slide_image"), ctx),
            button: links($, $(s), ctx)[0],
            background: n === undefined ? undefined : background(ctx.styles("slide", n)?.self, ctx.media),
          };
        }),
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
      const n = moduleNumber(cls, "fullwidth_portfolio");
      const border = n === undefined ? undefined : ctx.styles("fullwidth_portfolio", n)?.image?.["border-width"];
      return [{
        type: "projects",
        title,
        slugs: [...new Set(slugs)],
        layout: m.hasClass("et_pb_fullwidth_portfolio_carousel") ? "carousel" : "grid",
        gap: border ? parseFloat(border) : undefined,
      }];
    }
    case "blog":
      return [{ type: "posts", layout: "grid" }];
    case "post_carousel":
      return [{ type: "posts", layout: "carousel" }];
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
