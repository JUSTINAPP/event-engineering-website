import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { Skeleton } from "@/components/admin/Page";
import { SafetyNets } from "@/components/admin/SafetyNets";
import "../admin/admin.css";
import "./finder.css";

export const metadata: Metadata = {
  title: { default: "Project Finder", template: "%s | Project Finder" },
  robots: { index: false, follow: false },
  // Add to Home Screen (docs/stage-2.md 19–21)
  manifest: "/finder/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Finder", statusBarStyle: "default" },
  icons: { apple: "/finder/apple-icon.png" },
};

export const viewport: Viewport = { themeColor: "#0a69ad" };

/** Who's signed in decides what's shown, so it loads per request. */
export const instant = false;

/** Project Finder: a phone-first app for staff, outside /admin's menu. */
export default function FinderLayout({ children }: { children: ReactNode }) {
  return (
    <div className="admin finder">
      <SafetyNets>
        <Suspense fallback={<Skeleton />}>{children}</Suspense>
      </SafetyNets>
    </div>
  );
}
