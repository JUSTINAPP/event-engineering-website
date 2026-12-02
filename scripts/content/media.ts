import type { Img } from "../../lib/content/types";

type WpSize = { source_url?: string; width?: number; height?: number };
export type WpMedia = {
  id: number;
  source_url: string;
  alt_text?: string;
  mime_type: string;
  title?: { rendered: string };
  media_details?: { width?: number; height?: number; sizes?: Record<string, WpSize> };
};

const SIZE_SUFFIX = /-(?:\d+x\d+|scaled|rotated)(?=\.\w+$)/i;

/** Normalise any upload URL (resized, scaled, texturized `×`) to a lookup key. */
export function mediaKey(url: string): string {
  let path = url.trim();
  try {
    path = new URL(path, "https://www.eventengineering.com.au").pathname;
  } catch {
    /* keep as is */
  }
  return decodeURIComponent(path).replace(/×/g, "x").replace(SIZE_SUFFIX, "").toLowerCase();
}

export class MediaLibrary {
  private byKey = new Map<string, WpMedia>();
  private byId = new Map<number, WpMedia>();
  unmatched = new Set<string>();

  /**
   * @param altText approved alt text for images that have none in WordPress,
   *   keyed by mediaKey(url) (from data/alt-text.json)
   */
  constructor(
    items: WpMedia[],
    private altText = new Map<string, string>(),
  ) {
    for (const m of items) {
      this.byId.set(m.id, m);
      const urls = [m.source_url, ...Object.values(m.media_details?.sizes ?? {}).map((s) => s.source_url ?? "")];
      for (const u of urls) if (u && !this.byKey.has(mediaKey(u))) this.byKey.set(mediaKey(u), m);
    }
  }

  get(id: number | undefined | null): WpMedia | undefined {
    return id ? this.byId.get(id) : undefined;
  }

  /** Build an Img for a media item, or for a bare URL that may match one. */
  image(input: { id?: number | null; url?: string; alt?: string }): Img | undefined {
    const m = this.get(input.id) ?? (input.url ? this.byKey.get(mediaKey(input.url)) : undefined);
    if (!m) {
      if (!input.url) return undefined;
      const src = input.url.replace(/×/g, "x");
      if (src.includes("/wp-content/uploads/")) this.unmatched.add(mediaKey(src));
      return { src: absolute(src), alt: input.alt?.trim() || this.altText.get(mediaKey(src)) || "" };
    }
    if (!m.mime_type.startsWith("image/")) return undefined;
    const d = m.media_details ?? {};
    const sizes = Object.values(d.sizes ?? {})
      .filter((s): s is Required<WpSize> => !!s.source_url && !!s.width && !!s.height)
      // only sizes with the original aspect ratio (skip square thumbnails / crops)
      .filter((s) => !d.width || !d.height || Math.abs(s.width / s.height - d.width / d.height) < 0.02)
      .sort((a, b) => a.width - b.width);
    const set = new Map<number, string>(sizes.map((s) => [s.width, s.source_url]));
    if (d.width) set.set(d.width, m.source_url);
    return {
      src: m.source_url,
      alt: (input.alt?.trim() || m.alt_text?.trim() || this.altText.get(mediaKey(m.source_url)) || "").replace(/\s+/g, " "),
      width: d.width,
      height: d.height,
      srcSet: set.size > 1 ? [...set].map(([w, u]) => `${u} ${w}w`).join(", ") : undefined,
      mediaId: m.id,
    };
  }

  isVideo(url: string) {
    return /\.(mp4|webm|mov)$/i.test(url);
  }
}

export function absolute(url: string): string {
  if (url.startsWith("//")) return "https:" + url;
  if (url.startsWith("/")) return "https://www.eventengineering.com.au" + url;
  return url;
}
