/** Security headers on every response (next.config.ts):  npm test */
import assert from "node:assert/strict";
import { test } from "node:test";
import { matchHas } from "next/dist/shared/lib/router/utils/prepare-destination";
import nextConfig, { CSP } from "../next.config";
import { IFRAME_HOSTS } from "../lib/content/safe-html";

async function headersFor(host: string): Promise<Record<string, string>> {
  const rules = (await nextConfig.headers?.()) ?? [];
  const req = { headers: { host } } as unknown as Parameters<typeof matchHas>[0];
  const matching = rules.filter((r) => r.source === "/:path*" && matchHas(req, {}, r.has, r.missing));
  return Object.fromEntries(matching.flatMap((r) => r.headers).map((h) => [h.key.toLowerCase(), h.value]));
}

test("every response has the security headers, on every address", async () => {
  for (const host of ["www.eventengineering.com.au", "event-engineering-website.vercel.app"]) {
    const h = await headersFor(host);
    assert.equal(h["x-content-type-options"], "nosniff", host);
    assert.equal(h["referrer-policy"], "strict-origin-when-cross-origin", host);
    assert.match(h["permissions-policy"] ?? "", /camera=\(\)/, host);
    assert.equal(h["content-security-policy"], "frame-ancestors 'none'", `${host}: no other site can frame the pages`);
    assert.equal(h["x-frame-options"], "DENY", host);
    assert.equal(h["content-security-policy-report-only"], CSP, `${host}: the full policy only reports for now`);
  }
});

test("the report-only policy allows what pages use", () => {
  const directive = (name: string) => CSP.split("; ").find((d) => d.startsWith(`${name} `)) ?? "";
  for (const host of IFRAME_HOSTS) assert.ok(directive("frame-src").includes(`https://${host}`), `videos and maps from ${host}`);
  assert.ok(directive("img-src").includes("https://www.eventengineering.com.au"), "photos from the old website");
  assert.ok(directive("connect-src").includes("https://*.supabase.co"), "/admin and form uploads");
  assert.match(directive("object-src"), /'none'/);
  assert.match(directive("frame-ancestors"), /'none'/);
});
