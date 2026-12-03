"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Full-width hero slider (Divi fullwidth slider): slides cross-fade, with
 * arrows (shown on hover) and dot navigation. No autoplay, as on the live site.
 * Slides are rendered on the server and passed in as children.
 */
export function Slider({ children, label }: { children: ReactNode; label: string }) {
  const slides = Children.toArray(children);
  const [index, setIndex] = useState(0);
  const count = slides.length;
  const go = useCallback((i: number) => setIndex(((i % count) + count) % count), [count]);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(document.activeElement as HTMLElement | null)?.closest?.(".slider")) return;
      if (e.key === "ArrowLeft") go(index - 1);
      if (e.key === "ArrowRight") go(index + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index]);

  return (
    <div
      className="slider"
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        touchX.current = null;
      }}
    >
      {slides.map((slide, i) => (
        <div
          key={i}
          className={i === index ? "slider__slide is-active" : "slider__slide"}
          role="group"
          aria-roledescription="slide"
          aria-label={`${i + 1} of ${count}`}
          aria-hidden={i !== index}
          inert={i !== index}
        >
          {slide}
        </div>
      ))}
      {count > 1 && (
        <>
          <button type="button" className="slider__arrow slider__arrow--prev" aria-label="Previous slide" onClick={() => go(index - 1)} />
          <button type="button" className="slider__arrow slider__arrow--next" aria-label="Next slide" onClick={() => go(index + 1)} />
          <div className="slider__dots">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Go to slide ${i + 1}`}
                aria-current={i === index ? "true" : undefined}
                onClick={() => go(i)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
