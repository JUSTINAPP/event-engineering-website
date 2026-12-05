/** Rules for drawings uploaded with an enquiry, checked in the browser and again on the server. */

export const MAX_FILES = 5;
/** Upload links one visitor can have in 24 hours: a few goes at the form, with every file. */
export const MAX_FILES_PER_VISITOR = 15;
/** And everyone together, so nobody can fill the storage up. */
export const MAX_FILES_PER_DAY = 200;
const MAX_MB = 20;
export const MAX_BYTES = MAX_MB * 1024 * 1024;

/** Allowed extensions and the type each is stored as (browsers don't agree on one for DWG). */
const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  dwg: "image/vnd.dwg",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
  tif: "image/tiff",
  tiff: "image/tiff",
};

export type FileInfo = { name: string; size: number };

export const fileType = (name: string): string | undefined => TYPES[name.split(".").pop()!.toLowerCase()];

/** What's wrong with a file, or null if it's fine. */
export function fileProblem({ name, size }: FileInfo): string | null {
  if (!fileType(name)) return `${name} isn't a PDF, DWG or image.`;
  if (size > MAX_BYTES) return `${name} is over ${MAX_MB} MB.`;
  if (!size) return `${name} is empty.`;
  return null;
}

/** A name Storage accepts, keeping the extension. */
export const safeName = (name: string) => name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9._-]+/g, "-").slice(-100);
