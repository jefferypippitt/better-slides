import type { CanvasBox } from "./decks";
import { toSafeHttpUrl } from "./safe-url";

type Frame = Pick<CanvasBox, "x" | "y" | "w" | "h">;

/** A markdown image a section shows on a line of its own. */
export interface MarkdownImage {
  alt: string;
  caption?: string;
  url: string;
}

/**
 * `![alt](url "caption")` alone on its line. A `|size` at the end of the alt
 * (see lib/mdx-options.ts) is dropped: an image box sets its own size.
 */
const MARKDOWN_IMAGE_LINE_RE =
  /^[ \t]*!\[([^\]\n]*)\]\(\s*<?([^\s>)]+)>?(?:\s+"([^"\n]*)")?\s*\)[ \t]*$/gm;
const ALT_SIZE_RE = /\s*\|\s*\d{1,4}(?:%|px)?(?:\s*x\s*\d{1,4})?\s*$/;
/** Fenced code, whose image syntax is shown as text, not rendered. */
const FENCED_CODE_RE = /```[\s\S]*?```/g;
const EXTRA_BLANK_LINES_RE = /\n{3,}/g;

function imageLines(mdx: string): RegExpMatchArray[] {
  return [...mdx.replace(FENCED_CODE_RE, "").matchAll(MARKDOWN_IMAGE_LINE_RE)];
}

/** Images on lines of their own, with https URLs, in document order. */
export function findMarkdownImages(mdx: string): MarkdownImage[] {
  const images: MarkdownImage[] = [];
  for (const [, alt = "", rawUrl = "", caption] of imageLines(mdx)) {
    const url = toSafeHttpUrl(rawUrl);
    if (url) {
      images.push({
        alt: alt.replace(ALT_SIZE_RE, ""),
        url,
        ...(caption?.trim() ? { caption: caption.trim() } : {}),
      });
    }
  }
  return images;
}

/**
 * An image box for a markdown image, so it moves and resizes apart from its
 * section's text. It shows the whole image (no cropping) and its caption.
 */
export function createMarkdownImageBox(
  id: string,
  sectionId: string,
  image: MarkdownImage,
  frame: Frame,
  /** Click beat this picture waits for. 0 means it is visible immediately. */
  step = 0
): CanvasBox {
  return {
    id,
    kind: "image",
    sectionId,
    imageUrl: image.url,
    imageFit: "contain",
    ...(image.alt ? { imageAlt: image.alt } : {}),
    ...(image.caption ? { imageCaption: image.caption } : {}),
    ...(step > 0 ? { step } : {}),
    ...frame,
  };
}

/** URLs of the markdown images a slide shows in boxes of their own. */
export function getImageBoxUrls(boxes: CanvasBox[]): string[] {
  const urls = new Set<string>();
  for (const box of boxes) {
    if (box.kind === "image" && box.sectionId && box.imageUrl) {
      urls.add(box.imageUrl);
    }
  }
  return [...urls].sort();
}

/**
 * Removes the lines showing these images from a section's markdown. An image
 * with its own box on the slide is drawn there, not in the text as well.
 */
export function removeMarkdownImages(mdx: string, urls: string[]): string {
  if (urls.length === 0) {
    return mdx;
  }
  const remove = new Set(urls);
  return mdx
    .replace(MARKDOWN_IMAGE_LINE_RE, (line, _alt, rawUrl: string) => {
      const url = toSafeHttpUrl(rawUrl);
      return url && remove.has(url) ? "" : line;
    })
    .replace(EXTRA_BLANK_LINES_RE, "\n\n")
    .trim();
}
