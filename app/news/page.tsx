import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Sections } from "@/components/Blocks";
import { getPageByPath } from "@/lib/content";
import { metadataFor } from "@/lib/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPageByPath("/news/");
  return page ? metadataFor(page) : {};
}

/** The WordPress News page: banner, intro and a Divi blog module (generated from the posts). */
export default async function NewsPage() {
  const page = await getPageByPath("/news/");
  if (!page) notFound();
  return (
    <div className="page page--news">
      <Sections sections={page.sections} currentPath="/news/" />
    </div>
  );
}
