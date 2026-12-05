/** Which addresses can open the dev server (next.config.ts allowedDevOrigins):  npm test */
import assert from "node:assert/strict";
import { test } from "node:test";
import { isCsrfOriginAllowed } from "next/dist/server/app-render/csrf-protection";
import nextConfig from "../next.config";

const allowed = (host: string) => isCsrfOriginAllowed(host, nextConfig.allowedDevOrigins ?? []);

test("the dev server opens by IP, from a phone on the network, and at the Mac's own network address", () => {
  for (const host of ["127.0.0.1", "192.168.1.20", "192.0.0.2"]) assert.ok(allowed(host), host);
});

test("other sites still can't use the dev server", () => {
  for (const host of ["example.com", "10.0.0.5", "192.0.1.2"]) assert.ok(!allowed(host), host);
});
