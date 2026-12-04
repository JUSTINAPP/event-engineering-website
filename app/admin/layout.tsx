import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import "./admin.css";

export const metadata: Metadata = { title: { default: "Staff", template: "%s | Staff" }, robots: { index: false, follow: false } };

/** Admin pages depend on who's signed in, so they load per request. */
export const instant = false;

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="admin">
      <Suspense fallback={<p className="admin__main">Loading…</p>}>{children}</Suspense>
    </div>
  );
}
