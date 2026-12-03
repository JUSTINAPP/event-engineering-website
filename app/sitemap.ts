import type { MetadataRoute } from "next";
import { getSitemapEntries } from "@/lib/content";
import { SITE } from "@/lib/content/site";

/**
 * /sitemap.xml: every page, service, team member, project, project archive and
 * news post (the WordPress sitemap left the news posts out). Pages marked
 * noindex are left out.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries = await getSitemapEntries();
  return entries
    .sort((a, b) => a.path.localeCompare(b.path))
    .map((e) => ({
      url: new URL(e.path, SITE.url).href,
      lastModified: e.modified || undefined,
      images: e.image ? [e.image] : undefined,
    }));
}
