import { describe, expect, it } from "vitest";

import {
  createMarkdownImageBox,
  findMarkdownImages,
  getImageBoxUrls,
  removeMarkdownImages,
} from "./image-boxes";
import { createSectionSlide } from "./slide-generation";

const DISH = "https://images.unsplash.com/photo-1?w=1200";
const SKY = "https://images.unsplash.com/photo-2";
const BLANK_LINE_RUN_RE = /\n{3,}/;

const SECTION = `Intro text.

![A dish|70%](${DISH} "Green Bank. Photo: Unsplash.")

Inline ![icon](${SKY}) stays in the text.

![Sky](${SKY})

\`\`\`md
![Code](https://example.com/code.png)
\`\`\``;

describe("findMarkdownImages", () => {
  it("finds images on their own line, with captions, minus size suffixes", () => {
    expect(findMarkdownImages(SECTION)).toEqual([
      { alt: "A dish", url: DISH, caption: "Green Bank. Photo: Unsplash." },
      { alt: "Sky", url: SKY },
    ]);
  });

  it("skips relative and unsafe URLs", () => {
    expect(
      findMarkdownImages("![a](/local.png)\n\n![b](javascript:x)")
    ).toEqual([]);
  });
});

describe("removeMarkdownImages", () => {
  it("removes only the lines of images that have their own box", () => {
    const result = removeMarkdownImages(SECTION, [DISH]);
    expect(result).not.toContain(DISH);
    expect(result).toContain(`![Sky](${SKY})`);
    expect(result).toContain("Inline ![icon]");
    expect(result).not.toMatch(BLANK_LINE_RUN_RE);
  });

  it("leaves the markdown alone when no image has a box", () => {
    expect(removeMarkdownImages(SECTION, [])).toBe(SECTION);
  });
});

describe("getImageBoxUrls", () => {
  it("lists markdown image boxes, not images added from the Elements panel", () => {
    const frame = { x: 0, y: 0, w: 40, h: 40 };
    const fromMarkdown = createMarkdownImageBox(
      "a",
      "section",
      { alt: "", url: DISH },
      frame
    );
    const fromPanel = {
      id: "b",
      kind: "image" as const,
      imageUrl: SKY,
      ...frame,
    };
    expect(getImageBoxUrls([fromMarkdown, fromPanel])).toEqual([DISH]);
  });
});

describe("createSectionSlide with images", () => {
  it("puts the text left and each image in its own box on the right", () => {
    const images = findMarkdownImages(SECTION);
    const { canvasLayout } = createSectionSlide("intro", [], images);
    const [text, ...imageBoxes] = canvasLayout;
    expect(text?.kind).toBe("section");
    expect(imageBoxes.map((box) => box.imageUrl)).toEqual([DISH, SKY]);
    for (const box of imageBoxes) {
      expect(box.kind).toBe("image");
      expect(box.imageFit).toBe("contain");
      expect(box.x).toBeGreaterThan((text?.x ?? 0) + (text?.w ?? 0));
      expect(box.x + box.w).toBeLessThanOrEqual(100);
    }
  });
});
