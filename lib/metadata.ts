import type { Metadata } from "next";
import type { Page, Post, Project } from "./content";

/** Page metadata from the Yoast SEO fields carried over from WordPress. */
export function metadataFor(item: Page | Project | Post): Metadata {
  const title = item.seo.title ?? item.title;
  const description = item.seo.description ?? (item.excerpt || undefined);
  const image = item.seo.image ?? item.featuredImage?.src;
  return {
    // Yoast titles already include "| Event Engineering"
    title: item.seo.title ? { absolute: title } : title,
    description,
    alternates: { canonical: item.path },
    openGraph: {
      title,
      description,
      url: item.path,
      type: "date" in item && "categories" in item && !("tags" in item) ? "article" : "website",
      images: image ? [{ url: image }] : undefined,
    },
  };
}
