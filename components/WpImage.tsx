import type { Img } from "@/lib/content";

type Props = {
  image: Img;
  sizes?: string;
  className?: string;
  priority?: boolean;
};

/**
 * Images are served straight from the current WordPress uploads, using the
 * sizes WordPress already generated (srcSet). No next/image proxying yet.
 */
export function WpImage({ image, sizes = "100vw", className, priority }: Props) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={image.src}
      srcSet={image.srcSet}
      sizes={image.srcSet ? sizes : undefined}
      alt={image.alt}
      width={image.width}
      height={image.height}
      className={className}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
    />
  );
}
