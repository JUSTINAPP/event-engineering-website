import Link from "next/link";
import { getPosts } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { WpImage } from "./WpImage";

export async function PostList({ limit }: { limit?: number }) {
  const posts = (await getPosts()).slice(0, limit);
  return (
    <ul className="post-list">
      {posts.map((p) => (
        <li key={p.id}>
          <Link href={p.path} className="post-card">
            <div className="post-card__media">
              {p.featuredImage && <WpImage image={p.featuredImage} sizes="(min-width: 960px) 33vw, 100vw" />}
            </div>
            <div className="post-card__body">
              <time dateTime={p.date}>{formatDate(p.date)}</time>
              <h2>{p.title}</h2>
              <p>{p.excerpt}</p>
              <span className="more">Read more</span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
