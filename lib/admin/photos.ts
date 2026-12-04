/**
 * Photos live inside a job's page layout (`sections`): in galleries and as single
 * images. These read them as one ordered list and put a changed list back without
 * touching the rest of the page. Linked images (sponsor logos) aren't photos.
 */
import type { Block, Img, Section } from "../content/types";

function photosIn(b: Block): Img[] {
  if (b.type === "gallery") return b.images;
  if (b.type === "image" && !b.href) return [b.image];
  return [];
}

const blocksOf = (sections: Section[]) => sections.flatMap((s) => s.rows.flatMap((r) => r.columns.flatMap((c) => c.blocks)));

export const getPhotos = (sections: Section[]): Img[] => blocksOf(sections).flatMap(photosIn);

/**
 * Photos fill the page's places in order. Extra ones go in the last gallery (or a
 * new one at the end), and places left over are removed.
 */
export function setPhotos(sections: Section[], photos: Img[]): Section[] {
  const galleries = blocksOf(sections).filter((b) => b.type === "gallery");
  const lastGallery = galleries.at(-1);
  const queue = [...photos];
  let extra = Math.max(0, photos.length - getPhotos(sections).length);

  const place = (b: Block): Block[] => {
    const size = photosIn(b).length;
    if (b.type === "gallery") {
      const images = queue.splice(0, size + (b === lastGallery ? extra : 0));
      if (b === lastGallery) extra = 0;
      return images.length ? [{ ...b, images }] : [];
    }
    if (b.type !== "image" || !size) return [b];
    const image = queue.shift();
    return image ? [{ ...b, image }] : [];
  };
  const out = sections.map((s) => ({
    ...s,
    rows: s.rows.map((r) => ({ ...r, columns: r.columns.map((c) => ({ ...c, blocks: c.blocks.flatMap(place) })) })),
  }));
  if (queue.length) out.push({ rows: [{ columns: [{ width: 1, blocks: [{ type: "gallery", images: queue }] }] }] });
  return out;
}
