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
  return (await getTaxonomies()).projectCategories.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/project_category/[slug]">): Promise<Metadata> {
  const term = await getProjectTerm("category", (await params).slug);
  return term ? { title: `${term.name} projects`, alternates: { canonical: term.path } } : {};
}

export default async function ProjectCategoryPage({ params }: PageProps<"/project_category/[slug]">) {
  return <TermPage kind="category" slug={(await params).slug} />;
}
