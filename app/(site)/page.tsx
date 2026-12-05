import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Sections } from "@/components/Blocks";
import { getPageByPath } from "@/lib/content";
import { metadataFor } from "@/lib/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPageByPath("/");
  return page ? metadataFor(page) : {};
}

export default async function Home() {
  const page = await getPageByPath("/");
  if (!page) notFound();
  return (
    <div className="page page--home">
      <Sections sections={page.sections} currentPath="/" />
    </div>
  );
}
