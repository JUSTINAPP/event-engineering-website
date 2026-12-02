import type { Metadata } from "next";
import { TermPage } from "@/components/TermPage";
import { getProjectTerm, getTaxonomies } from "@/lib/content";

/**
 * Every valid path is listed in generateStaticParams and prerendered, so params
 * are awaited at the top level; this opts out of dev-only instant-nav validation.
 * Unknown paths never reach this route: proxy.ts sends them a real 404.
 */
export const instant = false;

export async function generateStaticParams() {
  return (await getTaxonomies()).projectTags.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/project_tag/[slug]">): Promise<Metadata> {
  const term = await getProjectTerm("tag", (await params).slug);
  return term ? { title: `${term.name} projects`, alternates: { canonical: term.path } } : {};
}

export default async function ProjectTagPage({ params }: PageProps<"/project_tag/[slug]">) {
  return <TermPage kind="tag" slug={(await params).slug} />;
}
