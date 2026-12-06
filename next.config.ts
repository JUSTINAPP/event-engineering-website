import type { NextConfig } from "next";
import { redirects } from "./lib/redirects";

/**
 * Where pages may load things from. Report-only for now: browsers log what it would block
 * (in the console) but block nothing, so it can be tightened without breaking pages first.
 * Next's own inline scripts need 'unsafe-inline' until pages use nonces.
 */
/**
 * The report-only policy. `next dev` runs code through eval (fast refresh, source maps),
 * so in development only the policy allows it; otherwise every page logged 90-140
 * "unsafe-eval" reports to the dev server. Production and builds never get it.
 */
export function cspFor(dev: boolean) {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    // Photos from the old website, and job photos and drawings in Supabase Storage
    "img-src 'self' data: blob: https://www.eventengineering.com.au https://*.supabase.co",
    "font-src 'self'",
    // /admin and the enquiry form's uploads talk to Supabase
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
    // Videos and maps in page HTML: the same hosts as IFRAME_HOSTS in lib/content/safe-html.ts
    "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://www.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/** `next dev` sets NODE_ENV to "development"; `next build` and `next start` set "production". */
export const CSP = cspFor(process.env.NODE_ENV === "development");

/** On every response. */
const SECURITY_HEADERS = [
  // Browsers mustn't guess a file's type (an uploaded "image" run as a script)
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Other sites see only this site's address, never the page someone came from
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // No page needs these. Photo uploads use the file picker, which doesn't need the camera.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
  // No other site can show these pages in a frame (to trick staff into clicking in /admin).
  // X-Frame-Options is the same rule for older browsers.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy-Report-Only", value: CSP },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Match the WordPress URLs (/about/, /project/halo-broadway-sydney/)
  trailingSlash: true,
  // Open the dev server from a phone on the same network, or by IP. Without this
  // Next blocks its dev connection, so pages never become interactive and keep reloading.
  // 192.0.0.* is the address the Mac reports as "Network" (192.0.0.2 on 6 Dec).
  allowedDevOrigins: ["127.0.0.1", "192.168.*.*", "192.0.0.*"],
  experimental: {
    // Don't reuse `next dev`'s compile cache (.next/dev/cache) across restarts. In
    // Next 16.4.6, a restored cache can make every page load answer the browser's
    // hot-reload connection with "restart", so /admin reloads many times a second
    // (and shows "could not finish this Suspense boundary"). Builds keep their cache.
    turbopackFileSystemCacheForDev: false,
  },
  // Old WordPress URLs: fixed -2/test/numeric slugs and legacy links (lib/redirects.ts)
  async redirects() {
    return redirects;
  },
  // The *.vercel.app addresses copy the real site, so keep them out of search results.
  // A header rather than robots.txt: Google has to be allowed to crawl a page to see it.
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      { source: "/:path*", has: [{ type: "host", value: ".*\\.vercel\\.app" }], headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
      { source: "/finder/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/share/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
  // lib/content reads the generated JSON at runtime for paths not prerendered
  outputFileTracingIncludes: {
    "/**": ["./data/content/**"],
  },
};

export default nextConfig;
