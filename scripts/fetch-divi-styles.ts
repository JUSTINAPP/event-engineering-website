/**
 * One-off export step: read the Divi-generated per-page CSS from the live site
 * and save the module design settings the REST API does not return
 * (backgrounds, text styles, card hover effects) to
 * data/wordpress-export/divi-styles.json.
 *
 *   npx tsx scripts/fetch-divi-styles.ts
 *
 * Divi keeps these settings in its own cached CSS, keyed by module number
 * (.et_pb_section_3, .et_pb_text_0, ...). Numbers count from 0 on each live
 * page; scripts/build-content.ts maps them back to modules by position.
 * Only desktop rules are kept, as raw CSS values; interpretation happens in
 * scripts/content/divi-styles.ts. Only CSS text is fetched, no images.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "data/wordpress-export");

const KINDS = ["section", "row", "slide", "text", "blurb", "fullwidth_portfolio"] as const;
type Kind = (typeof KINDS)[number];
/** part of the module a rule targets */
type Part = "self" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "header" | "hover" | "hoverImage" | "image";
export type RawStyles = Partial<Record<Kind, Record<number, Partial<Record<Part, Record<string, string>>>>>>;

const PROPS = [
  "background-color", "background-image", "font-family", "font-size", "font-weight", "color",
  "text-align", "line-height", "position", "box-shadow", "transform", "filter", "border-width", "border-bottom-width", "width", "max-width", "padding-top", "padding-bottom", "margin-left", "margin-right", "background-position", "margin-top", "margin-bottom", "padding-left", "padding-right",
];

type Item = { slug: string; link: string };
const read = (name: string): Item[] => JSON.parse(readFileSync(path.join(SRC, `${name}.json`), "utf8"));
const items = [
  ...read("pages").map((p) => ({ key: `page:${p.slug}`, url: p.link })),
  ...read("posts").map((p) => ({ key: `post:${p.slug}`, url: p.link })),
  ...read("projects").map((p) => ({ key: `project:${p.slug}`, url: p.link })),
];

/** Desktop rules of a stylesheet: top-level rules plus those in desktop-only @media blocks. */
function topLevelRules(css: string): { selectors: string[]; body: string }[] {
  const out: { selectors: string[]; body: string }[] = [];
  let depth = 0;
  let start = 0;
  let selector = "";
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (ch === "{") {
      if (depth === 0) selector = css.slice(start, i).trim();
      depth++;
      if (depth === 1) start = i + 1;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        const body = css.slice(start, i);
        if (!selector.startsWith("@")) out.push({ selectors: selector.split(","), body });
        // Divi writes some desktop-only values in @media (min-width: 981px)
        else if (/^@media[^{]*min-width:\s*981px/.test(selector) && !/max-width/.test(selector)) out.push(...topLevelRules(body));
        start = i + 1;
      } else if (depth < 0) depth = 0;
    }
  }
  return out;
}

function declarations(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const d of body.split(/;(?![^(]*\))/)) {
    const i = d.indexOf(":");
    if (i < 0) continue;
    const prop = d.slice(0, i).trim().toLowerCase();
    const value = d.slice(i + 1).replace(/!important/g, "").trim();
    if (PROPS.includes(prop) && value && value !== "initial") out[prop] = value;
  }
  return out;
}

const TARGET = new RegExp(`\\.et_pb_(${KINDS.join("|")})_(\\d+)(?![\\w-])`);

/** Which module and part a selector styles, or null. */
function target(sel: string): { kind: Kind; n: number; part: Part } | null {
  const s = sel.trim();
  if (/:before|:after|_tb_|_tablet|_phone/.test(s)) return null;
  const parts = s.split(/\s*>\s*|\s+/).filter(Boolean);
  // Index of the compound naming the module
  const i = parts.findLastIndex((p) => TARGET.test(p));
  if (i < 0) return null;
  const m = parts[i].match(TARGET)!;
  const kind = m[1] as Kind;
  const rest = parts.slice(i + 1);
  const hover = parts[i].includes(":hover");
  let part: Part | null = null;
  if (!rest.length || (rest.length === 1 && rest[0] === ".et_parallax_bg")) part = hover ? "hover" : "self";
  else if (rest.length === 1 && /^(p|\.et_pb_text_inner)$/.test(rest[0]) && !hover) part = "self";
  else if (/^h[1-6]$/.test(rest.at(-1)!) && !hover) part = rest.at(-1) as Part;
  else if (rest.some((r) => r.includes("et_pb_module_header")) && !hover) part = "header";
  else if (hover && rest.at(-1) === ".et_pb_main_blurb_image") part = "hoverImage";
  else if (!hover && rest.at(-1) === ".et_pb_portfolio_image") part = "image";
  return part ? { kind, n: Number(m[2]), part } : null;
}

export function extract(html: string): RawStyles {
  const styles: RawStyles = {};
  const css = [...html.matchAll(/<style[^>]*id="et-builder-module-design[^"]*"[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
  for (const rule of topLevelRules(css)) {
    const decl = declarations(rule.body);
    if (!Object.keys(decl).length) continue;
    for (const sel of rule.selectors) {
      const t = target(sel);
      if (!t) continue;
      const mod = ((styles[t.kind] ??= {})[t.n] ??= {});
      Object.assign((mod[t.part] ??= {}), decl);
    }
  }
  return styles;
}

async function main() {
  const out: Record<string, RawStyles> = {};
  const queue = [...items];
  const worker = async () => {
    for (let it = queue.shift(); it; it = queue.shift()) {
      const res = await fetch(it.url, { headers: { "User-Agent": "Mozilla/5.0 (site rebuild; content export)" } });
      if (!res.ok) {
        console.warn(`  ${res.status} ${it.url}`);
        continue;
      }
      const s = extract(await res.text());
      if (Object.keys(s).length) out[it.key] = s;
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(path.join(SRC, "divi-styles.json"), JSON.stringify(sorted) + "\n");
  console.log(`divi-styles: ${Object.keys(sorted).length} of ${items.length} pages, posts and projects`);
}

if (process.argv[1]?.endsWith("fetch-divi-styles.ts")) void main();
