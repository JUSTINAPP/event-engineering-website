/**
 * List every image on the site without alt text and draft alt text for review.
 *
 *   npx tsx scripts/alt-text-drafts.ts
 *
 * Writes data/alt-text.json (the drafts; set `approved: true` to use one) and
 * docs/alt-text-review.md (a readable list with thumbnails). Drafts are written
 * from context only (caption, file name, the page the image is on), not from
 * looking at the image, so each needs checking. Re-running keeps existing
 * entries and their edits, and adds newly found images.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import type { Block, Img, Page, Post, Project } from "../lib/content/types";
import { ALT_TEXT_FILE, readAltText, type AltTextEntry } from "./content/alt-text";
import { buildContent } from "./content/build";
import { plainText } from "./content/clean-html";
import { mediaKey } from "./content/media";

const REVIEW_FILE = path.resolve(import.meta.dirname, "../docs/alt-text-review.md");

const content = buildContent();
const wpMedia = new Map(content.media.map((m) => [m.id, m]));
const captionOf = (id?: number) => {
  const m = id ? (wpMedia.get(id) as { caption?: { rendered: string } } | undefined) : undefined;
  const c = plainText(m?.caption?.rendered ?? "");
  // WordPress sometimes stores the file URL as the caption
  return /^https?:\/\//.test(c) ? "" : c;
};

// ---------------------------------------------------------------- find images without alt

type Use = { img: Img; item: Page | Project | Post; role: string };
const uses = new Map<string, Use[]>();

function add(img: Img | undefined, item: Page | Project | Post, role: string) {
  if (!img) return;
  const key = mediaKey(img.src);
  uses.set(key, [...(uses.get(key) ?? []), { img, item, role }]);
}

function blockImages(b: Block, item: Page | Project | Post) {
  if (b.type === "image") add(b.image, item, "image");
  if (b.type === "gallery") b.images.forEach((i) => add(i, item, "gallery"));
  if (b.type === "card") add(b.image, item, "card");
  if (b.type === "quote") add(b.image, item, "quote");
  if (b.type === "slider") b.slides.forEach((s) => add(s.image, item, "slide"));
  if (b.type === "html") {
    for (const m of b.html.matchAll(/<img [^>]*>/g)) {
      const src = m[0].match(/src="([^"]+)"/)?.[1];
      if (src) add({ src, alt: m[0].match(/alt="([^"]*)"/)?.[1] ?? "" }, item, "inline");
    }
  }
}

for (const item of [...content.pages, ...content.projects, ...content.posts]) {
  add(item.featuredImage, item, "featured");
  for (const s of item.sections) for (const r of s.rows) for (const c of r.columns) c.blocks.forEach((b) => blockImages(b, item));
}

const missing = [...uses.entries()].filter(([, u]) => u.every((x) => !x.img.alt.trim()));

// ---------------------------------------------------------------- drafts

const NOISE = new Set(
  "img dsc dscf dji pxl mvimg photo image pic screenshot screen shot untitled design copy web final edit edited small large hi res lowres highres resized scaled rotated jpeg jpg png webp min new version crop cropped wa whatsapp fb insta ee e".split(
    " ",
  ),
);
const ACRONYMS = new Set("hsbc qvb mca uts unsw nsw tv abc sbs led uk usa nye ntv mof".split(" "));
const CLIENTS_PAGE = "/clients-people-we-work-with/";

/** Readable words from a file name, or "" when it's only camera numbers and noise. */
function fileNameWords(src: string, minWords: number): string {
  const stem = decodeURIComponent(src.split("/").pop() ?? "")
    .replace(/\.\w+$/, "")
    .replace(/-(\d+x\d+|scaled|rotated|e\d{10,})$/i, "")
    .replace(/event[\s_-]*engineering/gi, " ");
  const words = stem
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([a-zA-Z])(\d)|(\d)([a-zA-Z])/g, "$1$3 $2$4")
    .split(/[\s_\-.,()+]+/)
    .filter(
      (w) =>
        w &&
        !/^\d+$/.test(w) &&
        !/^\d+x\d+$/i.test(w) &&
        !/^[a-z]{0,3}\d+[a-z]*$/i.test(w) &&
        !NOISE.has(w.toLowerCase()),
    )
    .map((w) => (ACRONYMS.has(w.toLowerCase()) ? w.toUpperCase() : /[A-Z]/.test(w) ? w : w.toLowerCase()));
  if (words.filter((w) => w.length > 2).length < minWords) return "";
  const text = words.join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function draft(list: Use[]): AltTextEntry {
  const { img } = list[0];
  const items = [...new Map(list.map((u) => [u.item.path, u.item])).values()];
  const usedOn = items.map((i) => i.path);
  const owner = items[0];
  const isProject = "tags" in owner;
  const isLogo = owner.path === CLIENTS_PAGE;
  // Photo credits aren't descriptions
  const caption = /^(photo|image|picture)?\s*(credit|by|courtesy)|^©/i.test(captionOf(img.mediaId)) ? "" : captionOf(img.mediaId);
  const words = fileNameWords(img.src, isLogo ? 1 : 2);
  let alt: string;
  let basis: AltTextEntry["basis"];
  if (caption) {
    alt = caption;
    basis = "caption";
  } else if (words) {
    const mentionsOwner = owner.title
      .toLowerCase()
      .split(/\W+/)
      .some((w) => w.length > 3 && words.toLowerCase().includes(w));
    alt = isLogo ? `${words} logo` : isProject && !mentionsOwner ? `${words}, ${owner.title}` : words;
    basis = "file name";
  } else {
    alt = isProject ? `Photo from the ${owner.title.replace(/^the /i, "")} project` : isLogo ? "Client logo" : owner.title;
    basis = "page title";
  }
  return { src: img.src, mediaId: img.mediaId, usedOn, basis, alt: alt.replace(/\s+/g, " ").trim(), approved: false };
}

const existing = new Map(readAltText().map((e) => [mediaKey(e.src), e]));
const drafts = missing.map(([key, list]) => existing.get(key) ?? draft(list));
// Keep reviewed entries even though they no longer show as missing (their alt is now applied).
for (const [key, e] of existing) if (!drafts.some((d) => mediaKey(d.src) === key)) drafts.push(e);
drafts.sort((a, b) => a.usedOn[0].localeCompare(b.usedOn[0]) || a.src.localeCompare(b.src));

writeFileSync(ALT_TEXT_FILE, JSON.stringify(drafts, null, 2) + "\n");

// ---------------------------------------------------------------- review doc

const byBasis = (b: AltTextEntry["basis"]) => drafts.filter((d) => d.basis === b && !d.approved).length;
const esc = (s: string) => s.replace(/\|/g, "\\|");
const titleOf = new Map([...content.pages, ...content.projects, ...content.posts].map((i) => [i.path, i.title]));
const groups = new Map<string, AltTextEntry[]>();
for (const d of drafts) groups.set(d.usedOn[0], [...(groups.get(d.usedOn[0]) ?? []), d]);

const lines = [
  "# Alt text review",
  "",
  `${drafts.length} images on the site have no alt text in WordPress. Each has a draft below, also in \`data/alt-text.json\`.`,
  "",
  "The drafts were written from context only (the image's caption, its file name and the page it's on), not by looking at the images, so every one needs checking:",
  "",
  `- **caption** (${byBasis("caption")}): taken from the WordPress caption. Usually fine.`,
  `- **file name** (${byBasis("file name")}): from words in the file name. Check that it describes what's in the photo.`,
  `- **page title** (${byBasis("page title")}): the file name says nothing, so the draft is just the project or page name. Rewrite these.`,
  "",
  "To approve: in `data/alt-text.json`, correct `alt` and set `approved` to `true`; for a purely decorative image set `alt` to `\"\"` and approve it. Approved text is used on the next `npm run content` (and by `npm run db:import`). Regenerate this list with `npx tsx scripts/alt-text-drafts.ts`; it keeps your edits.",
  "",
];
for (const [p, list] of groups) {
  lines.push(`## ${esc(titleOf.get(p) ?? p)} (\`${p}\`)`, "", "| Image | Draft alt text | Basis | Also on |", "|---|---|---|---|");
  for (const d of list) {
    const file = decodeURIComponent(d.src.split("/").pop() ?? "");
    lines.push(
      `| <a href="${d.src}"><img src="${d.src}" width="120" alt=""></a><br>${esc(file)} | ${esc(d.alt)}${d.approved ? " ✅" : ""} | ${d.basis} | ${d.usedOn.slice(1).join(", ")} |`,
    );
  }
  lines.push("");
}
writeFileSync(REVIEW_FILE, lines.join("\n"));

console.log(
  `alt text: ${drafts.length} images without alt text (${byBasis("caption")} from captions, ${byBasis("file name")} from file names, ` +
    `${byBasis("page title")} page title only) -> data/alt-text.json, docs/alt-text-review.md`,
);
