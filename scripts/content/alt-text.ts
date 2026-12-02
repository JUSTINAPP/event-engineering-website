/**
 * Alt text for images that have none in WordPress: drafts in data/alt-text.json,
 * written by scripts/alt-text-drafts.ts. An entry is used on the site once a
 * reviewer has checked (or rewritten) its `alt` and set `approved: true`.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { mediaKey } from "./media";

export const ALT_TEXT_FILE = path.resolve(import.meta.dirname, "../../data/alt-text.json");

export type AltTextEntry = {
  src: string;
  mediaId?: number;
  /** Pages the image appears on */
  usedOn: string[];
  /** Where the draft came from: "caption", "file name" or "page title" (the weakest: needs rewriting) */
  basis: "caption" | "file name" | "page title";
  /** Draft alt text; edit freely before approving. "" marks the image as decorative. */
  alt: string;
  approved: boolean;
};

export function readAltText(): AltTextEntry[] {
  return existsSync(ALT_TEXT_FILE) ? (JSON.parse(readFileSync(ALT_TEXT_FILE, "utf8")) as AltTextEntry[]) : [];
}

/** Approved alt text by mediaKey(src), for MediaLibrary. */
export function approvedAltText(): Map<string, string> {
  return new Map(readAltText().filter((e) => e.approved && e.alt.trim()).map((e) => [mediaKey(e.src), e.alt.trim()]));
}
