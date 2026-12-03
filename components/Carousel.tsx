"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Horizontal carousel (Divi fullwidth portfolio carousel, and the home page
 * news carousel). Items are rendered on the server; layout (items per view,
 * gaps, arrow style) comes from CSS via `className`. Arrows page by one view.
 */
export function Carousel({ children, className, label }: { children: ReactNode; className: string; label: string }) {
  const track = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () =>
      setEdge({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const page = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const item = el.firstElementChild as HTMLElement | null;
    const step = item ? item.getBoundingClientRect().width : el.clientWidth;
    // Page by the number of whole items in view; wrap around at the ends like Divi.
    const perView = Math.max(1, Math.floor((el.clientWidth + 1) / step));
    if (dir === 1 && edge.end) return el.scrollTo({ left: 0, behavior: "smooth" });
    if (dir === -1 && edge.start) return el.scrollTo({ left: el.scrollWidth, behavior: "smooth" });
    el.scrollBy({ left: dir * perView * step, behavior: "smooth" });
  };

  return (
    <div className={`carousel ${className}`} role="region" aria-roledescription="carousel" aria-label={label}>
      <ul ref={track} className="carousel__track">
        {children}
      </ul>
      <button type="button" className="carousel__arrow carousel__arrow--prev" aria-label="Previous" onClick={() => page(-1)} />
      <button type="button" className="carousel__arrow carousel__arrow--next" aria-label="Next" onClick={() => page(1)} />
    </div>
  );
}
