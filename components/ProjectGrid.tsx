import Link from "next/link";
import { getProjectGrid, getTaxonomies, type Summary } from "@/lib/content";
import { WpImage } from "./WpImage";

/** Category used by WordPress to pick home-page projects; not a real filter. */
const HIDDEN_CATEGORIES = ["event-home-page"];

export function ProjectCards({ projects }: { projects: Summary[] }) {
  return (
    <ul className="card-grid">
      {projects.map((p) => (
        <li key={p.id}>
          <Link href={p.path} className="project-card">
            <div className="project-card__media">
              {p.featuredImage && <WpImage image={p.featuredImage} sizes="(min-width: 960px) 33vw, (min-width: 600px) 50vw, 100vw" />}
            </div>
            <span className="project-card__title">{p.title}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export async function ProjectFilters({ active }: { active?: string }) {
  const { projectCategories } = await getTaxonomies();
  const cats = projectCategories.filter((c) => c.count > 0 && !HIDDEN_CATEGORIES.includes(c.slug));
  return (
    <nav className="filters" aria-label="Project categories">
      <Link href="/engineering-portfolio/" aria-current={!active ? "page" : undefined}>
        All
      </Link>
      {cats.map((c) => (
        <Link key={c.slug} href={c.path} aria-current={active === c.slug ? "page" : undefined}>
          {c.name}
        </Link>
      ))}
    </nav>
  );
}

export async function ProjectGrid(props: { title?: string; slugs?: string[]; categories?: string[]; tag?: string; filters?: boolean }) {
  const projects = await getProjectGrid({ slugs: props.slugs, categories: props.categories, tag: props.tag });
  if (!projects.length) return null;
  return (
    <div className="project-grid">
      {props.title && <h2>{props.title}</h2>}
      {props.filters && <ProjectFilters />}
      <ProjectCards projects={projects} />
    </div>
  );
}
