"use client";

import { useEffect } from "react";

// Once per page load, even when React runs effects twice in development
const counted = new Set<string>();

/**
 * Counts this share page as opened. It runs in the browser, so link previews in
 * Messages or WhatsApp, which don't run scripts, aren't counted (docs/stage-2.md 17).
 */
export function CountOpen({ code }: { code: string }) {
  useEffect(() => {
    if (counted.has(code)) return;
    counted.add(code);
    void fetch("/api/share-open/", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }), keepalive: true }).catch(() => {});
  }, [code]);
  return null;
}
