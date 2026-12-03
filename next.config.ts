import type { NextConfig } from "next";
import { redirects } from "./lib/redirects";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Match the WordPress URLs (/about/, /project/halo-broadway-sydney/)
  trailingSlash: true,
  // Old WordPress URLs: fixed -2/test/numeric slugs and legacy links (lib/redirects.ts)
  async redirects() {
    return redirects;
  },
  // lib/content reads the generated JSON at runtime for paths not prerendered
  outputFileTracingIncludes: {
    "/**": ["./data/content/**"],
  },
};

export default nextConfig;
