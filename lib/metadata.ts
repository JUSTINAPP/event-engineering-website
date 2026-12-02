import type { Metadata } from "next";
import type { Page, Post, Project, Seo, Term } from "./content";

type Item = Page | Project | Post;

const isPost = (item: Item): item is Post => "categories" in item && !("tags" in item);

/** Shared fields from the Yoast SEO data carried over from WordPress. */
function fromSeo(seo: Seo, fallback: { title: string; description?: string; image?: string; path: string }): Metadata {
  const description = seo.description ?? (fallback.description || undefined);
  const image = seo.image ?? fallback.image;
  return {
    // Yoast titles already include the site name; otherwise the layout's template adds it.
    title: seo.title ? { absolute: seo.title } : fallback.title,
    description,
    alternates: { canonical: fallback.path },
    robots: seo.noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      title: seo.ogTitle ?? seo.title ?? fallback.title,
      description: seo.ogDescription ?? description,
      url: fallback.path,
      images: image ? [{ url: image, width: seo.imageWidth, height: seo.imageHeight }] : undefined,
    },
    twitter: { card: image ? "summary_large_image" : "summary" },
  };
}

/** Metadata for a page, project or news post. */
export function metadataFor(item: Item): Metadata {
  const meta = fromSeo(item.seo, {
    title: item.title,
    description: item.excerpt,
    image: item.featuredImage?.src,
    path: item.path,
  });
  if (isPost(item)) {
    meta.openGraph = { ...meta.openGraph, type: "article", publishedTime: item.date, modifiedTime: item.modified };
  }
  return meta;
}

/** Metadata for a project category or tag archive. */
export function termMetadata(term: Term): Metadata {
  return fromSeo(term.seo ?? {}, { title: `${term.name} projects`, description: term.description, path: term.path });
}
