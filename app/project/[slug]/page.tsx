import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Sections } from "@/components/Blocks";
import { getProject, getProjects, type Section } from "@/lib/content";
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

/** The shared Divi "More work" module at the foot of every live project page: all projects, newest first. */
const MORE_WORK: Section = {
  fullwidth: true,
  role: "more-work",
  rows: [
    {
      columns: [
        {
          width: 1,
          blocks: [
            { type: "heading", level: 1, text: "More work from Event Engineering", align: "center" },
            { type: "projects", layout: "carousel" },
          ],
        },
      ],
    },
  ],
};

export default async function ProjectPage({ params }: PageProps<"/project/[slug]">) {
  const { slug } = await params;
  const project = await getProject(slug);
  if (!project) notFound();

  // A few projects have no Divi content: show the title over the featured image.
  const sections: Section[] = project.sections.length
    ? project.sections
    : [
        {
          background: { image: project.featuredImage },
          rows: [{ width: "full", columns: [{ width: 1, blocks: [{ type: "html", html: `<h1>${escapeHtml(project.title)}</h1>`, dark: true, align: "center" }] }] }],
        },
      ];

  return (
    <article className="page page--project">
      <Sections sections={[...sections, MORE_WORK]} currentPath={project.path} />
    </article>
  );
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}
