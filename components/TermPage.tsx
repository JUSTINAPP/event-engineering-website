import { notFound } from "next/navigation";
import { getProjectTerm } from "@/lib/content";
import { ProjectFilters, ProjectGrid } from "./ProjectGrid";

/** Shared template for /project_category/[slug]/ and /project_tag/[slug]/ (WordPress archives). */
export async function TermPage({ kind, slug }: { kind: "category" | "tag"; slug: string }) {
  const term = await getProjectTerm(kind, slug);
  if (!term) notFound();
  return (
    <div className="page page--term">
      <section className="section banner" style={{ "--pt": "0px", "--pb": "0px" } as React.CSSProperties}>
        <div className="row row--full" style={{ "--pt": "40px", "--pb": "40px" } as React.CSSProperties}>
          <h1>{term.name}</h1>
        </div>
      </section>
      <section className="section">
        <div className="row row--wide">
          {term.description && <p style={{ textAlign: "center", paddingBottom: 30 }}>{term.description}</p>}
          {kind === "category" && <ProjectFilters active={slug} />}
        </div>
        <ProjectGrid {...(kind === "category" ? { categories: [slug] } : { tag: slug })} layout="grid" gap={8} />
      </section>
    </div>
  );
}
