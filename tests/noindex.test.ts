/** The *.vercel.app copies of the site stay out of search results, and the real domain doesn't:  npm test */
import assert from "node:assert/strict";
import { test } from "node:test";
// Next's own matcher for `has` conditions, so this checks the rule the way Next applies it
import { matchHas } from "next/dist/shared/lib/router/utils/prepare-destination";
import nextConfig from "../next.config";
import robots from "../app/robots";

async function robotsHeader(host: string): Promise<string | undefined> {
  const rules = (await nextConfig.headers?.()) ?? [];
  const req = { headers: { host } } as unknown as Parameters<typeof matchHas>[0];
  const matching = rules.filter((r) => r.source === "/:path*" && matchHas(req, {}, r.has, r.missing));
  return matching.flatMap((r) => r.headers).find((h) => h.key.toLowerCase() === "x-robots-tag")?.value;
}

test("the vercel.app addresses tell search engines not to index them", async () => {
  assert.equal(await robotsHeader("event-engineering-website.vercel.app"), "noindex");
  assert.equal(await robotsHeader("event-engineering-website-4xsrbxwhg-jonas-allen-co.vercel.app"), "noindex");
  assert.equal(await robotsHeader("EVENT-ENGINEERING-WEBSITE.VERCEL.APP:443"), "noindex");
});

test("the real domain, and look-alikes, can still be indexed", async () => {
  for (const host of ["www.eventengineering.com.au", "eventengineering.com.au", "localhost:3000", "vercel.app.example.com", "notvercel.app"]) {
    assert.equal(await robotsHeader(host), undefined, host);
  }
});

test("robots.txt still lets search engines crawl the site, so they can see the header", () => {
  const rules = [robots().rules].flat();
  assert.ok(rules.some((r) => r.userAgent === "*" && [r.allow].flat().includes("/")));
  assert.ok(!rules.some((r) => [r.disallow].flat().includes("/")));
});

 test("finder and shared projects stay out of search engines on every host", async () => {
  const rules = await nextConfig.headers!();
  for (const source of ["/finder/:path*", "/share/:path*"]) {
    const rule = rules.find((rule) => rule.source === source);
    assert.ok(rule);
    assert.equal(rule.has, undefined);
    assert.equal(rule.headers.find((header) => header.key === "X-Robots-Tag")?.value, "noindex, nofollow");
  }
});
