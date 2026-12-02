import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Sections } from "@/components/Blocks";
import { ProjectCards } from "@/components/ProjectGrid";
import { WpImage } from "@/components/WpImage";
import { getProject, getProjects, getRelatedProjects, getTaxonomies } from "@/lib/content";
import { metadataFor } from "@/lib/metadata";

/**
 * Every valid path is listed in generateStaticParams and prerendered, so params
 * are awaited at the top level; this opts out of dev-only instant-nav validation.
 * Unknown paths never reach this route: proxy.ts sends them a real 404.
 */
export const instant = false;

export async function generateStaticParams() {
  return (await getProjects()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/project/[slug]">): Promise<Metadata> {
  const project = await getProject((await params).slug);
  return project ? metadataFor(project) : {};
}

export default async function ProjectPage({ params }: PageProps<"/project/[slug]">) {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) notFound();
  const [related, { projectCategories }] = await Promise.all([getRelatedProjects(slug), getTaxonomies()]);
  const cats = projectCategories.filter((c) => project.categories.includes(c.slug) && c.slug !== "event-home-page");
  const hasHeading = project.sections[0]?.rows[0]?.columns[0]?.blocks[0]?.type === "heading";

  return (
    <article className="project">
      {!hasHeading && (
        <header className="section section--hero">
          <div className="container">
            <h1>{project.title}</h1>
          </div>
        </header>
      )}
      <Sections sections={project.sections} heroImage={project.featuredImage} />
      {project.sections.length === 0 && project.featuredImage && (
        <div className="container figure">
          <WpImage image={project.featuredImage} sizes="(min-width: 1200px) 1200px, 100vw" priority />
        </div>
      )}
      {cats.length > 0 && (
        <div className="container project__terms">
          {cats.map((c) => (
            <Link key={c.slug} href={c.path} className="tag">
              {c.name}
            </Link>
          ))}
        </div>
      )}
      {related.length > 0 && (
        <section className="section section--muted">
          <div className="container">
            <h2>More work from Event Engineering</h2>
            <ProjectCards projects={related} />
          </div>
        </section>
      )}
    </article>
  );
}
