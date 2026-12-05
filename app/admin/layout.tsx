import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Skeleton } from "@/components/admin/Page";
import "./admin.css";

export const metadata: Metadata = { title: { default: "Staff", template: "%s | Staff" }, robots: { index: false, follow: false } };

/** Admin pages depend on who's signed in, so they load per request. */
export const instant = false;

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="admin">
      <Suspense
        fallback={
          <>
            <div className="admin__top" />
            <div className="admin__main">
              <Skeleton />
            </div>
          </>
        }
      >
        {children}
      </Suspense>
    </div>
  );
}
