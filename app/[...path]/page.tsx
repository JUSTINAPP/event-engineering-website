import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Sections } from "@/components/Blocks";
import { WpImage } from "@/components/WpImage";
import { getPageByPath, getPagePaths, getPostByPath, getPostPaths } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { metadataFor } from "@/lib/metadata";

/**
 * Every valid path is listed in generateStaticParams and prerendered, so params
 * are awaited at the top level; this opts out of dev-only instant-nav validation.
 * Unknown paths never reach this route: proxy.ts sends them a real 404.
 */
export const instant = false;

/** Pages with their own route under app/. */
const OWN_ROUTES = new Set(["/", "/news/"]);

export async function generateStaticParams() {
  const paths = [...(await getPagePaths()), ...(await getPostPaths())].filter((p) => !OWN_ROUTES.has(p));
  return paths.map((p) => ({ path: p.split("/").filter(Boolean) }));
}

async function resolve(params: PageProps<"/[...path]">["params"]) {
  const { path } = await params;
  const p = `/${path.join("/")}/`;
  if (OWN_ROUTES.has(p)) return null;
  const page = await getPageByPath(p);
  if (page) return { kind: "page" as const, item: page };
  const post = await getPostByPath(p);
  if (post) return { kind: "post" as const, item: post };
  return null;
}

export async function generateMetadata({ params }: PageProps<"/[...path]">): Promise<Metadata> {
  const r = await resolve(params);
  return r ? metadataFor(r.item) : {};
}

export default async function ContentPage({ params }: PageProps<"/[...path]">) {
  const r = await resolve(params);
  if (!r) notFound();

  if (r.kind === "post") {
    const post = r.item;
    return (
      <article className="post">
        <header className="container post__header">
          <Link href="/news/" className="back">
            ← News
          </Link>
          <time dateTime={post.date}>{formatDate(post.date)}</time>
        </header>
        {post.featuredImage && (
          <div className="container post__image">
            <WpImage image={post.featuredImage} sizes="(min-width: 1200px) 1200px, 100vw" priority />
          </div>
        )}
        <Sections sections={post.sections} />
      </article>
    );
  }

  const page = r.item;
  return (
    <article className={`page page--${page.kind}`}>
      {page.kind === "team" && (
        <div className="container">
          <Link href="/about/" className="back">
            ← Our team
          </Link>
        </div>
      )}
      <Sections sections={page.sections} heroImage={page.featuredImage} />
    </article>
  );
}
