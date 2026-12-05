"use client";

import { useEffect } from "react";
import { Empty } from "@/components/admin/Page";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <Empty title="This page didn’t load">
      <p>Nothing you’ve saved is lost. Check your internet connection, then try again.</p>
      <button type="button" onClick={() => retry()}>
        Try again
      </button>
    </Empty>
  );
}
