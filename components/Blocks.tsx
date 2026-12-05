import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { Background, Block, Font, Padding, Section, TextStyle } from "@/lib/content";
import { EnquiryForm } from "./forms/EnquiryForm";
import { NewsletterForm } from "./forms/NewsletterForm";
import { safeHtml } from "@/lib/content/safe-html";
import { enquiriesEnabled, newsletterEnabled } from "@/lib/forms/config";
import { Popup } from "./Popup";
import { PostList } from "./PostList";
import { Portfolio, ProjectGrid } from "./ProjectGrid";
import { Slider } from "./Slider";
import { Carousel } from "./Carousel";
import { WpImage } from "./WpImage";

type Options = {
  /** Path of the page being rendered (e.g. to leave the current post out of "other news"). */
  currentPath?: string;
};

const FONT_VAR: Record<Font, string> = {
  Raleway: "var(--font-raleway), sans-serif",
  Montserrat: "var(--font-montserrat), sans-serif",
  "Open Sans": "var(--font-open-sans), sans-serif",
  Poppins: "var(--font-poppins), sans-serif",
  Karla: "var(--font-karla), sans-serif",
};

const cx = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(" ");

/** Inline CSS for a Divi text style. */
function textCss(s?: TextStyle): CSSProperties {
  if (!s) return {};
  const css: CSSProperties = {
    fontFamily: s.font && FONT_VAR[s.font],
    fontSize: s.size && `${s.size}px`,
    fontWeight: s.weight,
    color: s.color,
    textAlign: s.align,
    lineHeight: s.lineHeight,
  };
  // Leave unset keys out so they don't override other inline styles (e.g. the module's alignment).
  return Object.fromEntries(Object.entries(css).filter(([, v]) => v !== undefined && v !== ""));
}

/** CSS custom properties consumed by `.prose h1..h4` (see globals.css). */
function headingVars(h?: Partial<Record<"h1" | "h2" | "h3" | "h4", TextStyle>>): CSSProperties {
  const vars: Record<string, string | number> = {};
  for (const [level, s] of Object.entries(h ?? {})) {
    if (!s) continue;
    if (s.font) vars[`--${level}-font`] = FONT_VAR[s.font];
    if (s.size) vars[`--${level}-size`] = `${s.size}px`;
    if (s.weight) vars[`--${level}-weight`] = s.weight;
    if (s.color) vars[`--${level}-color`] = s.color;
    if (s.align) vars[`--${level}-align`] = s.align;
    if (s.lineHeight) vars[`--${level}-lh`] = s.lineHeight;
  }
  return vars as CSSProperties;
}

function paddingVars(p?: Padding): CSSProperties {
  const v: Record<string, string> = {};
  if (p?.top !== undefined) v["--pt"] = `${p.top}px`;
  if (p?.bottom !== undefined) v["--pb"] = `${p.bottom}px`;
  if (p?.x) v["--px"] = `${p.x}px`;
  if (p?.marginTop) v["marginTop"] = `${p.marginTop}px`;
  if (p?.marginBottom) v["marginBottom"] = `${p.marginBottom}px`;
  return v as CSSProperties;
}

function backgroundCss(bg?: Background): CSSProperties {
  return bg?.color ? { backgroundColor: bg.color } : {};
}

function BackgroundLayers({ bg, priority }: { bg?: Background; priority?: boolean }) {
  if (!bg?.image && !bg?.gradient) return null;
  return (
    <>
      {bg.image && (
        <WpImage image={bg.image} className="bg__image" sizes="100vw" priority={priority} style={bg.position ? { objectPosition: bg.position } : undefined} />
      )}
      {bg.gradient && <div className="bg__gradient" style={{ backgroundImage: bg.gradient }} />}
    </>
  );
}

/** Render converted Divi sections: section > row > column > blocks. */
export function Sections({ sections, currentPath }: { sections: Section[] } & Options) {
  return (
    <>
      {sections.map((section, i) => {
        if (section.role === "popup") return <PopupSection key={i} section={section} />;
        const bg = section.background;
        const layered = !!(bg?.image || bg?.gradient);
        const slider = section.rows.length === 1 && section.rows[0].columns[0]?.blocks[0]?.type === "slider";
        return (
          <section
            key={i}
            className={cx("section", section.fullwidth && "section--fullwidth", layered && "has-bg", slider && "section--slider")}
            style={{ ...backgroundCss(bg), ...paddingVars(section.padding) }}
          >
            <BackgroundLayers bg={bg} priority={i === 0} />
            {section.rows.map((row, j) => {
              const rowLayered = !!(row.background?.image || row.background?.gradient);
              return (
                <div
                  key={j}
                  className={cx(
                    "row",
                    row.width && `row--${row.width}`,
                    row.gutter && `row--g${row.gutter}`,
                    row.columns.length > 1 && "row--cols",
                    row.mobileColumns && "row--keep-cols",
                    rowLayered && "has-bg",
                  )}
                  style={
                    {
                      "--cols": row.columns.map((c) => `minmax(0, ${c.width}fr)`).join(" "),
                      ...(row.widthPct ? { "--row-width": `${row.widthPct * 100}%` } : {}),
                      ...(row.maxWidth ? { "--row-max": row.maxWidth === "none" ? "none" : `${row.maxWidth}px` } : {}),
                      ...backgroundCss(row.background),
                      ...paddingVars(row.padding),
                    } as CSSProperties
                  }
                >
                  <BackgroundLayers bg={row.background} />
                  {row.columns.map((col, k) => (
                    <div key={k} className="column">
                      {col.blocks.map((b, n) => (
                        <BlockView key={n} block={b} currentPath={currentPath} />
                      ))}
                    </div>
                  ))}
                </div>
              );
            })}
          </section>
        );
      })}
    </>
  );
}

/** Divi exit-intent popup (newsletter sign-up). */
function PopupSection({ section }: { section: Section }) {
  return (
    <Popup>
      {section.rows.map((row, j) =>
        row.columns.map((col, k) => (
          <div key={`${j}-${k}`} className="column">
            {col.blocks.map((b, n) => (
              <BlockView key={n} block={b} />
            ))}
          </div>
        )),
      )}
    </Popup>
  );
}

function Html({ html, className = "prose", style }: { html: string; className?: string; style?: CSSProperties }) {
  // Cleaned again here: staff can save a job's page straight to the database, without the build's cleaning.
  return <div className={className} style={style} dangerouslySetInnerHTML={{ __html: safeHtml(html) }} />;
}

function MaybeLink({ href, children, className, style }: { href?: string; children: ReactNode; className?: string; style?: CSSProperties }) {
  if (!href) return <div className={className} style={style}>{children}</div>;
  return href.startsWith("/") ? (
    <Link href={href} className={className} style={style}>
      {children}
    </Link>
  ) : (
    <a href={href} className={className} style={style} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function Button({ label, href, className = "button" }: { label: string; href: string; className?: string }) {
  return (
    <MaybeLink href={href} className={className}>
      {label}
    </MaybeLink>
  );
}

export function BlockView({ block: b, currentPath }: { block: Block } & Options) {
  const align = b.align && { textAlign: b.align };
  switch (b.type) {
    case "heading": {
      // Divi fullwidth header: a centred section title with optional subtitle.
      const H = `h${b.level}` as "h1" | "h2" | "h3";
      return (
        <div
          className="fw-header"
          style={{
            ...align,
            minHeight: b.height,
            backgroundColor: b.color,
            // Divi keeps ~30px inside the header container even when the module padding is 0
            ...(b.padding?.top !== undefined ? { paddingTop: Math.max(b.padding.top, 30) } : {}),
            ...(b.padding?.bottom !== undefined ? { paddingBottom: Math.max(b.padding.bottom, 30) } : {}),
          }}
        >
          <H>{b.text}</H>
          {b.subtitle && <p className="fw-header__subtitle">{b.subtitle}</p>}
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
      return (
        <Html
          html={b.html}
          className={cx("prose", b.dark && "prose--dark", b.rule && "prose--rule", b.behindCard && "prose--behind", !!b.width && "prose--narrow")}
          style={{
            ...align,
            ...textCss(b.style),
            ...headingVars(b.headings),
            ...(b.width ? { maxWidth: `${b.width * 100}%` } : {}),
            ...(b.inset ? { marginInline: `min(${b.inset}px, 15%)` } : {}),
            ...(b.maxWidth ? { maxWidth: b.maxWidth, marginInline: "auto" } : {}),
            ...(b.spacing?.top !== undefined ? { paddingTop: b.spacing.top } : {}),
            ...(b.spacing?.bottom !== undefined && !b.rule ? { paddingBottom: b.spacing.bottom } : {}),
            ...(b.spacing?.marginBottom ? { marginBottom: b.spacing.marginBottom } : {}),
          }}
        />
      );
    case "image":
      return (
        <figure className="figure">
          <MaybeLink href={b.href}>
            <WpImage image={b.image} sizes="(min-width: 981px) 50vw, 100vw" />
          </MaybeLink>
        </figure>
      );
    case "gallery":
      if (b.layout === "slider") {
        return (
          <Carousel className="carousel--gallery" label="Gallery">
            {b.images.map((img, i) => (
              <li key={i}>
                <WpImage image={img} sizes="(min-width: 981px) 50vw, 100vw" />
              </li>
            ))}
          </Carousel>
        );
      }
      return (
        <ul className="gallery">
          {b.images.map((img, i) => (
            <li key={i}>
              <a href={img.src} target="_blank" rel="noopener noreferrer">
                <WpImage image={img} sizes="(min-width: 981px) 25vw, 50vw" />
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
        <MaybeLink
          href={b.href}
          className={cx("card", b.boxed && "card--boxed", b.hover && `card--${b.hover.effect}`)}
          style={
            {
              ...align,
              ...(b.hover?.imageOpacity !== undefined ? { "--hover-image-opacity": b.hover.imageOpacity } : {}),
            } as CSSProperties
          }
        >
          {b.image && (
            <div className="card__media">
              <WpImage image={b.image} sizes="(min-width: 981px) 33vw, 100vw" />
            </div>
          )}
          {b.title && (
            <h4 className="card__title" style={textCss(b.titleStyle)}>
              {b.title}
            </h4>
          )}
          {b.html && <Html html={b.html} className="card__text" style={textCss(b.textStyle)} />}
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
        <div className="buttons" style={align || undefined}>
          <Button {...b.link} className={/^view all$/i.test(b.link.label) ? "button button--text" : "button"} />
        </div>
      );
    case "quote":
      return (
        <blockquote className={cx("quote", b.image && "quote--portrait")}>
          {b.image && <WpImage image={b.image} className="quote__portrait" sizes="90px" />}
          <Html html={b.html} className="quote__text" />
          {(b.author || b.role) && (
            <footer>
              {b.author && <strong>{b.author}</strong>}
              {b.role && <span>{b.role}</span>}
            </footer>
          )}
        </blockquote>
      );
    case "slider":
      return (
        <Slider label="Our services">
          {b.slides.map((s, i) => (
            <div key={i} className="slide" style={backgroundCss(s.background)}>
              <BackgroundLayers bg={s.background} priority={i === 0} />
              {s.image && <WpImage image={s.image} className="slide__image" sizes="50vw" />}
              <div className="slide__description">
                {s.title && (
                  <h2 className="slide__title">{s.href ? <Link href={s.href}>{s.title}</Link> : s.title}</h2>
                )}
                {s.html && <Html html={s.html} className="slide__content" />}
                {s.button && <Button {...s.button} />}
              </div>
            </div>
          ))}
        </Slider>
      );
    case "divider":
      return <hr className="divider" />;
    case "projects":
      // A grid of every project is the portfolio
      if (b.layout === "grid" && !b.slugs && !b.categories) return <Portfolio gap={b.gap} />;
      return <ProjectGrid title={b.title} slugs={b.slugs} categories={b.categories} layout={b.layout} gap={b.gap} />;
    case "posts":
      return <PostList limit={b.limit} layout={b.layout} exclude={currentPath} />;
    case "contact-form":
      return <EnquiryForm submitLabel={b.submitLabel} enabled={enquiriesEnabled()} />;
    case "newsletter":
      return <NewsletterForm text={b.text} enabled={newsletterEnabled()} />;
  }
}
