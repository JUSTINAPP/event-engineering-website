import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { Block, Img, Section } from "@/lib/content";
import { ContactForm } from "./forms/ContactForm";
import { NewsletterForm } from "./forms/NewsletterForm";
import { PostList } from "./PostList";
import { ProjectGrid } from "./ProjectGrid";
import { WpImage } from "./WpImage";

type Options = {
  /** Used as the background of a leading title/slider section. */
  heroImage?: Img;
};

/** Render converted Divi sections: section > row > column > blocks. */
export function Sections({ sections, heroImage }: { sections: Section[] } & Options) {
  const visible = sections.filter((s) => s.role !== "popup");
  return (
    <>
      {visible.map((section, i) => {
        const first = section.rows[0]?.columns[0]?.blocks[0];
        const isHero = i === 0 && section.rows.length === 1 && (first?.type === "heading" && first.level === 1 || first?.type === "slider");
        const bg = section.background ?? (isHero ? heroImage : undefined);
        return (
          <section key={i} className={["section", isHero && "section--hero", bg && "section--bg"].filter(Boolean).join(" ")}>
            {bg && <WpImage image={bg} className="section__bg" sizes="100vw" priority={i === 0} />}
            <div className={section.fullwidth && !isHero ? "container container--wide" : "container"}>
              {section.rows.map((row, j) => (
                <div
                  key={j}
                  className="row"
                  style={{ "--cols": row.columns.map((c) => `minmax(0, ${c.width}fr)`).join(" ") } as CSSProperties}
                >
                  {row.columns.map((col, k) => (
                    <div key={k} className="column">
                      {col.blocks.map((b, n) => (
                        <BlockView key={n} block={b} />
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}

function Html({ html, className = "prose" }: { html: string; className?: string }) {
  // Content is sanitised at build time (scripts/content/clean-html.ts).
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

function MaybeLink({ href, children, className }: { href?: string; children: ReactNode; className?: string }) {
  if (!href) return <div className={className}>{children}</div>;
  return href.startsWith("/") ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function Button({ label, href }: { label: string; href: string }) {
  return (
    <MaybeLink href={href} className="button">
      {label}
    </MaybeLink>
  );
}

export function BlockView({ block: b }: { block: Block }) {
  switch (b.type) {
    case "heading": {
      const H = `h${b.level}` as "h1" | "h2" | "h3";
      return (
        <div className="heading">
          <H>{b.text}</H>
          {b.subtitle && <p className="heading__subtitle">{b.subtitle}</p>}
          {b.html && <Html html={b.html} />}
          {!!b.buttons?.length && (
            <div className="buttons">
              {b.buttons.map((l) => (
                <Button key={l.href} {...l} />
              ))}
            </div>
          )}
        </div>
      );
    }
    case "html":
      return <Html html={b.html} />;
    case "image":
      return (
        <figure className="figure">
          <MaybeLink href={b.href}>
            <WpImage image={b.image} sizes="(min-width: 960px) 50vw, 100vw" />
          </MaybeLink>
        </figure>
      );
    case "gallery":
      return (
        <ul className="gallery">
          {b.images.map((img, i) => (
            <li key={i}>
              <a href={img.src} target="_blank" rel="noopener noreferrer">
                <WpImage image={img} sizes="(min-width: 960px) 25vw, 50vw" />
              </a>
            </li>
          ))}
        </ul>
      );
    case "embed":
      return (
        <div className="embed">
          <iframe
            src={b.src}
            title={b.title ?? `${b.provider === "vimeo" ? "Vimeo" : "YouTube"} video`}
            loading="lazy"
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
          />
        </div>
      );
    case "video":
      return (
        <div className="embed">
          <video src={b.src} poster={b.poster} controls preload="metadata" playsInline />
        </div>
      );
    case "card":
      return (
        <MaybeLink href={b.href} className="card">
          {b.image && (
            <div className="card__media">
              <WpImage image={b.image} sizes="(min-width: 960px) 33vw, 100vw" />
            </div>
          )}
          {b.title && <h3 className="card__title">{b.title}</h3>}
          {b.html && <Html html={b.html} />}
        </MaybeLink>
      );
    case "cta":
      return (
        <div className="cta">
          {b.title && <h2>{b.title}</h2>}
          {b.html && <Html html={b.html} />}
          {b.button && <Button {...b.button} />}
        </div>
      );
    case "button":
      return (
        <div className="buttons">
          <Button {...b.link} />
        </div>
      );
    case "quote":
      return (
        <blockquote className="quote">
          <Html html={b.html} />
          {(b.author || b.role) && (
            <footer>
              {b.image && <WpImage image={b.image} className="quote__portrait" sizes="80px" />}
              <span>
                {b.author && <strong>{b.author}</strong>}
                {b.role && <span>{b.role}</span>}
              </span>
            </footer>
          )}
        </blockquote>
      );
    case "slider": {
      // Static hero: the home slider's six slides repeat the six service cards below it.
      // All slides are kept in the content data; only the first is shown for now.
      const s = b.slides[0];
      if (!s) return null;
      return (
        <div className="slider">
          {s.image && <WpImage image={s.image} sizes="100vw" />}
          {s.title && <h1>{s.title}</h1>}
          {s.html && <Html html={s.html} />}
          {s.button && <Button {...s.button} />}
        </div>
      );
    }
    case "divider":
      return <hr className="divider" />;
    case "projects":
      return <ProjectGrid title={b.title} slugs={b.slugs} categories={b.categories} filters={!b.slugs?.length && !b.categories?.length} />;
    case "posts":
      return <PostList limit={b.limit} />;
    case "contact-form":
      return <ContactForm fields={b.fields} submitLabel={b.submitLabel} />;
    case "newsletter":
      return <NewsletterForm text={b.text} />;
  }
}
