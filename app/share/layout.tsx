import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import "./share.css";

// Links are private to whoever they were sent to (docs/stage-2.md 16)
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** A clean page for a client: no site menu. Each link loads per request. */
export default function ShareLayout({ children }: { children: ReactNode }) {
  return (
    <div className="share">
      <Suspense fallback={<p className="share__loading">Loading…</p>}>{children}</Suspense>
    </div>
  );
}
