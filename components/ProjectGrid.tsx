import Link from "next/link";
import type { CSSProperties } from "react";
import { getProjectGrid, getTaxonomies, type Summary } from "@/lib/content";
import { Carousel } from "./Carousel";
import { WpImage } from "./WpImage";

/** Category used by WordPress to pick home-page projects; not a real filter. */
const HIDDEN_CATEGORIES = ["event-home-page"];

/** One project tile: image with the title on a hover overlay (Divi fullwidth portfolio). */
function Tile({ p }: { p: Summary }) {
  return (
    <Link href={p.path} className="tile">
      <span className="tile__media">
        {p.featuredImage && <WpImage image={p.featuredImage} sizes="(min-width: 981px) 25vw, (min-width: 768px) 50vw, 100vw" />}
      </span>
      <span className="tile__overlay">
        <span className="tile__title">{p.title}</span>
      </span>
    </Link>
  );
}

/** Project cards with visible titles (used on category and tag pages). */
export function ProjectCards({ projects }: { projects: Summary[] }) {
  return (
    <ul className="card-grid">
      {projects.map((p) => (
        <li key={p.id}>
          <Link href={p.path} className="project-card">
            <div className="project-card__media">
              {p.featuredImage && <WpImage image={p.featuredImage} sizes="(min-width: 981px) 33vw, (min-width: 600px) 50vw, 100vw" />}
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

type Props = {
  title?: string;
  slugs?: string[];
  categories?: string[];
  tag?: string;
  layout?: "grid" | "carousel";
  /** White border around each image, px */
  gap?: number;
  projects?: Summary[];
};

export async function ProjectGrid(props: Props) {
  const projects = props.projects ?? (await getProjectGrid({ slugs: props.slugs, categories: props.categories, tag: props.tag }));
  if (!projects.length) return null;
  const style = { "--tile-border": `${props.gap ?? 0}px` } as CSSProperties;
  const items = projects.map((p) => (
    <li key={p.id}>
      <Tile p={p} />
    </li>
  ));
  return (
    <div className="projects" style={style}>
      {props.title && <h2 className="projects__title">{props.title}</h2>}
      {props.layout === "carousel" ? (
        <Carousel className="carousel--projects" label={props.title ?? "Projects"}>
          {items}
        </Carousel>
      ) : (
        <ul className="tile-grid">{items}</ul>
      )}
    </div>
  );
}
