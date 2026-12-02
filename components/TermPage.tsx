import { notFound } from "next/navigation";
import { getProjectTerm } from "@/lib/content";
import { ProjectFilters, ProjectGrid } from "./ProjectGrid";

/** Shared template for /project_category/[slug]/ and /project_tag/[slug]/. */
export async function TermPage({ kind, slug }: { kind: "category" | "tag"; slug: string }) {
  const term = await getProjectTerm(kind, slug);
  if (!term) notFound();
  return (
    <>
      <section className="section section--hero">
        <div className="container">
          <p className="eyebrow">{kind === "category" ? "Portfolio" : "Projects tagged"}</p>
          <h1>{term.name}</h1>
          {term.description && <p>{term.description}</p>}
        </div>
      </section>
      <section className="section">
        <div className="container">
          {kind === "category" && <ProjectFilters active={slug} />}
          <ProjectGrid {...(kind === "category" ? { categories: [slug] } : { tag: slug })} />
        </div>
      </section>
    </>
  );
}
