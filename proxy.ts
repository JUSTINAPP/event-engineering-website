/**
 * Real 404s for unknown URLs.
 *
 * With Cache Components every route is a prerendered shell, so an unknown path
 * under a dynamic route (e.g. /[...path]) would otherwise be served as HTTP 200
 * with the not-found UI streamed in. Here the path is checked against the list
 * of known pages written by `npm run content`, and anything else is rewritten
 * to the not-found page with status 404.
 *
 * Redirects in next.config.ts run before this, so old WordPress URLs still
 * redirect. With Supabase configured, `npm run content` fills the list from
 * Supabase (scripts/sync-paths.ts), so a page added in Supabase is served
 * after the next build.
 */
import { NextResponse, type NextRequest } from "next/server";
import paths from "./data/content/paths.json";

const known = new Set<string>(paths);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const p = pathname.endsWith("/") ? pathname : `${pathname}/`;
  if (known.has(p)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/_not-found", request.url), { status: 404 });
}

export const config = {
  // Skip Next internals, API routes and files with an extension (favicon, images, etc.)
  matcher: ["/((?!_next/|api/|.*\\.[^/]+$).*)"],
};
