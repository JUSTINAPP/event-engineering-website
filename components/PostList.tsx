import Link from "next/link";
import { getPosts, type Summary } from "@/lib/content";
import { Carousel } from "./Carousel";
import { WpImage } from "./WpImage";

/** News card as on the live News page (Divi blog module, grid layout). */
function NewsCard({ p }: { p: Summary }) {
  return (
    <article className="news-card">
      <Link href={p.path} className="news-card__media" tabIndex={-1} aria-hidden="true">
        {p.featuredImage && <WpImage image={p.featuredImage} sizes="(min-width: 981px) 30vw, 100vw" />}
      </Link>
      <h2 className="news-card__title">
        <Link href={p.path}>{p.title}</Link>
      </h2>
      <div className="news-card__body">
        <p>{p.excerpt}</p>
        <Link href={p.path} className="news-card__more">
          Read more
        </Link>
      </div>
    </article>
  );
}

/** Slide of the home page news carousel (Divi "post carousel" plugin). */
function CarouselCard({ p }: { p: Summary }) {
  return (
    <article className="post-slide">
      <Link href={p.path} className="post-slide__media" tabIndex={-1} aria-hidden="true">
        {p.featuredImage && <WpImage image={p.featuredImage} sizes="(min-width: 981px) 27vw, 80vw" />}
      </Link>
      <div className="post-slide__body">
        <h4 className="post-slide__title">
          <Link href={p.path}>{p.title}</Link>
        </h4>
        <p className="post-slide__excerpt">{p.excerpt}</p>
        <Link href={p.path} className="post-slide__more">
          Read more
        </Link>
      </div>
    </article>
  );
}

export async function PostList({ limit, layout = "grid", exclude }: { limit?: number; layout?: "grid" | "carousel"; exclude?: string }) {
  const posts = (await getPosts()).filter((p) => p.path !== exclude).slice(0, limit);
  if (layout === "carousel") {
    return (
      <Carousel className="carousel--posts" label="News">
        {posts.map((p) => (
          <li key={p.id}>
            <CarouselCard p={p} />
          </li>
        ))}
      </Carousel>
    );
  }
  return (
    <ul className="news-grid">
      {posts.map((p) => (
        <li key={p.id}>
          <NewsCard p={p} />
        </li>
      ))}
    </ul>
  );
}
