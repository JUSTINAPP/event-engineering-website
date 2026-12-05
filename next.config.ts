import type { NextConfig } from "next";
import { redirects } from "./lib/redirects";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Match the WordPress URLs (/about/, /project/halo-broadway-sydney/)
  trailingSlash: true,
  // Open the dev server from a phone on the same network, or by IP. Without this
  // Next blocks its dev connection, so pages never become interactive and keep reloading.
  allowedDevOrigins: ["127.0.0.1", "192.168.*.*"],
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
