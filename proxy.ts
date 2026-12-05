/**
 * Real 404s for unknown URLs, and the sign-in check for /admin.
 *
 * With Cache Components every route is a prerendered shell, so an unknown path
 * under a dynamic route (e.g. /[...path]) would otherwise be served as HTTP 200
 * with the not-found UI streamed in. Here the path is checked against the list
 * of known pages written by `npm run content`, and anything else is rewritten
 * to the not-found page with status 404.
 *
 * Redirects in next.config.ts run before this, so old WordPress URLs still
 * redirect. With Supabase configured, `npm run content` fills the list from
 * Supabase (scripts/sync-paths.ts). Jobs switched on since the last build are
 * looked up in Supabase; other new pages are served after the next build.
 */
import { NextResponse, type NextRequest } from "next/server";
import paths from "./data/content/paths.json";
import { AFTER_SIGN_IN, SIGNED_OUT } from "./lib/admin/signed-out";
import { supabasePublicConfig } from "./lib/supabase/config";
import { sessionClient } from "./lib/supabase/session";

const known = new Set<string>(paths);

const notFound = (request: NextRequest) => NextResponse.rewrite(new URL("/_not-found", request.url), { status: 404 });

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const p = pathname.endsWith("/") ? pathname : `${pathname}/`;
  if (p.startsWith("/admin/") || p.startsWith("/finder/")) return admin(request, p);
  const share = /^\/share\/([0-9a-f]{32})\/$/.exec(p);
  if (share) return (await isLiveShare(share[1])) ? NextResponse.next() : notFound(request);
  if (known.has(p) || (await isNewJob(p))) return NextResponse.next();
  return notFound(request);
}

/** A job switched on since the last build. The public key only sees jobs that are on the website. */
async function isNewJob(p: string): Promise<boolean> {
  const cfg = supabasePublicConfig();
  if (!cfg || !/^\/project\/[a-z0-9-]+\/$/.test(p)) return false;
  try {
    const res = await fetch(`${cfg.url}/rest/v1/projects?select=id&path=eq.${p}`, {
      headers: { apikey: cfg.key },
      signal: AbortSignal.timeout(3000),
    });
    return res.ok && ((await res.json()) as unknown[]).length > 0;
  } catch {
    return false;
  }
}

/**
 * A Project Finder link (/share/<code>/) that works: not withdrawn or made up. Checked
 * here because with Cache Components a not-found page inside the page would still be
 * sent as HTTP 200. share_page() only tells visitors what's on the page anyway.
 */
async function isLiveShare(code: string): Promise<boolean> {
  const cfg = supabasePublicConfig();
  if (!cfg) return false;
  try {
    const res = await fetch(`${cfg.url}/rest/v1/rpc/share_page`, {
      method: "POST",
      headers: { apikey: cfg.key, "content-type": "application/json" },
      body: JSON.stringify({ code }),
      signal: AbortSignal.timeout(3000),
    });
    return res.ok && (await res.json()) !== null;
  } catch {
    return false;
  }
}

const SIGNED_OUT_PAGES = ["/admin/login/", "/admin/auth/confirm/"];

/**
 * Keeps the session fresh for /admin and /finder, and sends signed-out visitors to the login page. Pages
 * and Server Actions check again that the person is staff (lib/admin/auth.ts).
 */
async function admin(request: NextRequest, p: string) {
  let response = NextResponse.next({ request });
  const db = sessionClient({
    getAll: () => request.cookies.getAll(),
    setAll(list, headers) {
      list.forEach(({ name, value }) => request.cookies.set(name, value));
      response = NextResponse.next({ request });
      list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
    },
  });
  if (!db) return notFound(request);
  if (SIGNED_OUT_PAGES.includes(p)) return response;
  const { data } = await db.auth.getUser();
  if (data.user) return response;
  // Saving something: say so, rather than send them to another page and lose what they typed
  if (request.headers.has("next-action")) return new NextResponse(SIGNED_OUT, { status: 401, headers: { "content-type": "text/plain" } });
  const login = NextResponse.redirect(new URL("/admin/login/", request.url));
  // Back to Project Finder after signing in (app/admin/auth/confirm/route.ts)
  if (p.startsWith("/finder/")) {
    login.cookies.set(AFTER_SIGN_IN, "/finder/", { path: "/admin/", maxAge: 60 * 60, httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:" });
  }
  return login;
}

export const config = {
  // Skip Next internals, API routes and files with an extension (favicon, images, etc.)
  matcher: ["/((?!_next/|api/|.*\\.[^/]+$).*)"],
};
