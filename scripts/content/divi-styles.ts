/**
 * Turn the raw Divi CSS values saved by scripts/fetch-divi-styles.ts into the
 * typed, sanitised style fields of the content model.
 */
import type { Align, Background, Block, Font, Padding, TextStyle } from "../../lib/content/types";
import type { MediaLibrary } from "./media";

type Decl = Record<string, string>;
type ModuleStyles = Partial<Record<string, Decl>>;
export type RawStyles = Partial<Record<string, Record<number, ModuleStyles>>>;

/** Module numbers in the export's HTML continue across pages; live CSS counts from 0. */
export type Numbering = (kind: string, n: number) => ModuleStyles | undefined;

export function numbering(raw: RawStyles | undefined, offsets: Record<string, number> = {}): Numbering {
  return (kind, n) => raw?.[kind]?.[n - (offsets[kind] ?? 0)];
}

const FONTS: Font[] = ["Raleway", "Montserrat", "Open Sans", "Poppins", "Karla"];

export function color(v?: string): string | undefined {
  if (!v) return undefined;
  const c = v.trim();
  return /^#[0-9a-f]{3,8}$/i.test(c) || /^rgba?\([\d\s.,%]+\)$/i.test(c) ? c.toLowerCase() : undefined;
}

export function gradient(v?: string): string | undefined {
  const g = v?.match(/linear-gradient\((?:[^()]|\([^()]*\))*\)/i)?.[0];
  if (!g || g.includes("#2b87da")) return undefined; // Divi's default gradient never shows under an image
  return /^linear-gradient\([\w\s#.,%()-]+\)$/i.test(g) ? g : undefined;
}

const px = (v?: string) => {
  const m = v?.match(/^([\d.]+)(px)?$/);
  return m ? Number(m[1]) : undefined;
};

export function textStyle(d?: Decl): TextStyle | undefined {
  if (!d) return undefined;
  const family = d["font-family"]?.split(",")[0].replace(/['"]/g, "").trim();
  const style: TextStyle = {
    font: FONTS.find((f) => f === family),
    size: px(d["font-size"]),
    weight: Number(d["font-weight"]) || undefined,
    color: color(d.color),
    align: (["left", "center", "right"] as Align[]).find((a) => a === d["text-align"]),
    lineHeight: /^[\d.]+(em|px)?$/.test(d["line-height"] ?? "") ? d["line-height"] : undefined,
  };
  return compact(style);
}

export function background(d: Decl | undefined, media: MediaLibrary, extraImage?: string, extraPosition?: string): Background | undefined {
  const url = extraImage ?? d?.["background-image"]?.match(/url\(["']?([^"')]+)["']?\)/)?.[1];
  if (extraPosition && d && !d["background-position"]) d = { ...d, "background-position": extraPosition };
  else if (extraPosition && !d) d = { "background-position": extraPosition };
  const bg: Background = {
    color: color(d?.["background-color"]),
    // Presets copied from another site point at its uploads; they never show on the live site.
    image: url?.includes("eventengineering.com.au/wp-content/uploads/") ? media.image({ url }) : undefined,
    gradient: gradient(d?.["background-image"]),
    position: /^(left|center|right|top|bottom|[\d.]+%)(\s+(left|center|right|top|bottom|[\d.]+%))?$/.test(d?.["background-position"] ?? "")
      ? d!["background-position"]
      : undefined,
  };
  return compact(bg);
}

/** Card (Divi blurb) presentation from its module styles. */
export function cardStyle(s: ModuleStyles | undefined): Partial<Extract<Block, { type: "card" }>> {
  if (!s) return {};
  const bg = color(s.self?.["background-color"]);
  const boxed = !!bg && bg !== "rgba(255,255,255,0)" && !/^rgba\([^)]*,\s*0\)$/.test(bg);
  const opacity = Number(s.hoverImage?.filter?.match(/opacity\(([\d.]+)%\)/)?.[1]);
  const zoom = /scale/.test(s.hover?.transform ?? "");
  let hover: Extract<Block, { type: "card" }>["hover"];
  if (opacity) hover = { effect: opacity <= 20 ? "reveal" : "fade", imageOpacity: opacity / 100 };
  else if (zoom) hover = { effect: "zoom" };
  return compact({ boxed: boxed || undefined, titleStyle: textStyle(s.header), textStyle: textStyle(s.self), hover }) ?? {};
}

/** Html (Divi text module) presentation from its module styles. */
export function htmlStyle(s: ModuleStyles | undefined): Partial<Extract<Block, { type: "html" }>> {
  if (!s) return {};
  const headings = compact({
    h1: textStyle(s.h1),
    h2: textStyle(s.h2),
    h3: textStyle(s.h3),
    h4: textStyle(s.h4),
  });
  const width = Number(s.self?.width?.match(/^([\d.]+)%$/)?.[1]);
  const ml = px(s.self?.["margin-left"]);
  const inset = ml && ml === px(s.self?.["margin-right"]) ? ml : undefined;
  return compact({
    style: textStyle(s.self),
    headings,
    rule: (px(s.self?.["border-bottom-width"]) ?? 0) > 0 || undefined,
    behindCard: s.self?.position === "absolute" || undefined,
    width: width && width < 100 ? width / 100 : undefined,
    inset,
    maxWidth: px(s.self?.["max-width"]),
    spacing: padding(s.self),
  }) ?? {};
}

function compact<T extends object>(o: T): T | undefined {
  const entries = Object.entries(o).filter(([, v]) => v !== undefined && v !== null);
  return entries.length ? (Object.fromEntries(entries) as T) : undefined;
}

/** Divi row max-width ("1450px", "100%") -> px or "none"; undefined for the default. */
export function rowMaxWidth(v?: string): number | "none" | undefined {
  if (!v) return undefined;
  if (/^(100%|none)$/.test(v)) return "none";
  const n = v.match(/^(\d+)px$/)?.[1];
  return n && n !== "1080" ? Number(n) : undefined;
}

/** Custom vertical padding of a section or row. */
export function padding(d?: Decl): Padding | undefined {
  const signed = (v?: string) => {
    const m = v?.match(/^(-?[\d.]+)px$/);
    return m ? Number(m[1]) : undefined;
  };
  const pl = px(d?.["padding-left"]);
  return compact({
    top: px(d?.["padding-top"]),
    bottom: px(d?.["padding-bottom"]),
    x: pl && pl === px(d?.["padding-right"]) ? pl : undefined,
    marginTop: signed(d?.["margin-top"]),
    marginBottom: signed(d?.["margin-bottom"]),
  });
}
