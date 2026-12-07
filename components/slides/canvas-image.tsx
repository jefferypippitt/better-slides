import type { CanvasBox } from "@/lib/decks";

interface CanvasImageProps {
  box: Pick<CanvasBox, "imageAlt" | "imageCaption" | "imageFit" | "imageUrl">;
}

/**
 * An image box's picture, filling the box. Images from markdown show whole
 * (scaled to fit) with their caption underneath; others crop to fill.
 */
export function CanvasImage({ box }: CanvasImageProps) {
  const fit = box.imageFit === "contain" ? "object-contain" : "object-cover";
  return (
    <figure className="m-0 flex h-full w-full flex-col">
      {/* biome-ignore lint/performance/noImgElement: user-provided external URLs require img tag */}
      {/* biome-ignore lint/correctness/useImageSize: dimensions are controlled via CSS for user-provided URLs */}
      <img
        alt={box.imageAlt ?? ""}
        className={`min-h-0 w-full flex-1 ${fit}`}
        src={box.imageUrl}
      />
      {box.imageCaption ? (
        <figcaption className="shrink-0 pt-[0.5em] text-center text-[0.75em] text-muted-foreground leading-snug">
          {box.imageCaption}
        </figcaption>
      ) : null}
    </figure>
  );
}
