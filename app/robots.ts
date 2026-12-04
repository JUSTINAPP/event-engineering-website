import type { MetadataRoute } from "next";
import { SITE } from "@/lib/content/site";

/** /robots.txt: everything may be crawled; points crawlers at the sitemap. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin/"] },
    sitemap: new URL("/sitemap.xml", SITE.url).href,
  };
}
