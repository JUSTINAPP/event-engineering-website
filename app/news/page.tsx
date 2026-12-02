import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Sections } from "@/components/Blocks";
import { PostList } from "@/components/PostList";
import { getPageByPath } from "@/lib/content";
import { metadataFor } from "@/lib/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPageByPath("/news/");
  return page ? metadataFor(page) : {};
}

/**
 * The WordPress News page lists posts as hand-written text. Here only its intro
 * (first section) is kept and the list is generated from the posts.
 */
export default async function NewsPage() {
  const page = await getPageByPath("/news/");
  if (!page) notFound();
  return (
    <>
      <Sections sections={page.sections.slice(0, 1)} heroImage={page.featuredImage} />
      <section className="section">
        <div className="container">
          <PostList />
        </div>
      </section>
    </>
  );
}
