import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Sections } from "@/components/Blocks";
import { getPageByPath, getPagePaths, getPostByPath, getPostPaths } from "@/lib/content";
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
  // Posts carry their own title and images in their Divi content, as on the live site.
  const kind = r.kind === "post" ? "post" : r.item.kind;
  return (
    <article className={`page page--${kind}`}>
      <Sections sections={r.item.sections} currentPath={r.item.path} />
    </article>
  );
}
