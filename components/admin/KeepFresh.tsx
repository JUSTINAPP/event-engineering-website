"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const EVERY_MS = 60_000;

/** Shows other people's changes and new enquiries: each minute, and when you come back to the tab. */
export function KeepFresh() {
  const router = useRouter();
  useEffect(() => {
    const go = () => document.visibilityState === "visible" && router.refresh();
    const timer = setInterval(go, EVERY_MS);
    document.addEventListener("visibilitychange", go);
    window.addEventListener("focus", go);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", go);
      window.removeEventListener("focus", go);
    };
  }, [router]);
  return null;
}
