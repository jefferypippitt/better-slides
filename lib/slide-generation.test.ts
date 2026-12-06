import { describe, expect, it } from "vitest";

import type { SlideLayout } from "./decks";
import { parseMarkdownSections } from "./sections";
import {
  appendUnplacedSectionSlides,
  findUnplacedSectionIds,
  generateSlidesFromSections,
  placeWidgetOnSlides,
} from "./slide-generation";

const MDX = `## What is this?

A short description.

## The Idea

Explain the thinking.

## How It Works

- Step one
- Step two
`;

const sections = parseMarkdownSections(MDX);

function sectionIdsOf(slides: SlideLayout[]): (string | undefined)[] {
  return slides.map((slide) => slide.canvasLayout[0]?.sectionId);
}

describe("generateSlidesFromSections", () => {
  it("makes one slide per section, in order, with a body box", () => {
    const slides = generateSlidesFromSections(sections);
    expect(sectionIdsOf(slides)).toEqual([
      "what-is-this-",
      "the-idea",
      "how-it-works",
    ]);
    for (const slide of slides) {
      expect(slide.canvasLayout).toHaveLength(1);
      expect(slide.canvasLayout[0]).toMatchObject({
        kind: "section",
        textStyle: "body",
      });
      expect(slide.speakerNotes).toBe("");
    }
    expect(new Set(slides.map((slide) => slide.id)).size).toBe(3);
  });

  it("skips repeated headings, which share a section id", () => {
    const repeated = parseMarkdownSections("## Recap\n\nA\n\n## Recap\n\nB");
    expect(generateSlidesFromSections(repeated)).toHaveLength(1);
  });
});

describe("findUnplacedSectionIds / appendUnplacedSectionSlides", () => {
  it("lists sections no slide shows and appends slides for them", () => {
    const [first] = generateSlidesFromSections(sections);
    const slides = first ? [first] : [];
    expect(findUnplacedSectionIds(slides, sections)).toEqual([
      "the-idea",
      "how-it-works",
    ]);
    const next = appendUnplacedSectionSlides(slides, sections);
    expect(sectionIdsOf(next)).toEqual([
      "what-is-this-",
      "the-idea",
      "how-it-works",
    ]);
    expect(next[0]).toBe(first);
  });

  it("returns the same slides when every section is placed", () => {
    const slides = generateSlidesFromSections(sections);
    expect(appendUnplacedSectionSlides(slides, sections)).toBe(slides);
  });
});

function widgetsOf(slide: SlideLayout | undefined) {
  return (slide?.canvasLayout ?? []).filter((box) => box.kind === "component");
}

describe("widgets used inline in a section", () => {
  const widgetSections = parseMarkdownSections(
    "## Calculator\n\nTry it:\n\n<WeightCalculator />\n\n## Plain\n\nJust text.\n"
  );

  it("get a box of their own when slides are generated", () => {
    const slides = generateSlidesFromSections(widgetSections, [
      "WeightCalculator",
    ]);
    expect(widgetsOf(slides[0])).toMatchObject([
      { componentName: "WeightCalculator", sectionId: "calculator" },
    ]);
    expect(widgetsOf(slides[1])).toEqual([]);
  });

  it("get a box of their own when unplaced sections are added", () => {
    const slides = appendUnplacedSectionSlides([], widgetSections, [
      "WeightCalculator",
    ]);
    expect(widgetsOf(slides[0])).toHaveLength(1);
  });

  it("get a box once the missing widget is uploaded", () => {
    const slides = generateSlidesFromSections(widgetSections);
    const next = placeWidgetOnSlides(
      slides,
      widgetSections,
      "WeightCalculator"
    );
    const [sectionBox, widgetBox] = next[0]?.canvasLayout ?? [];
    expect(widgetBox).toMatchObject({
      kind: "component",
      componentName: "WeightCalculator",
      sectionId: "calculator",
    });
    expect(
      (widgetBox?.y ?? 0) >= (sectionBox?.y ?? 0) + (sectionBox?.h ?? 0)
    ).toBe(true);
    expect(widgetsOf(next[1])).toEqual([]);
    // Uploading it again does not add a second box.
    expect(
      placeWidgetOnSlides(next, widgetSections, "WeightCalculator")
    ).toEqual(next);
  });

  it("stay in the text when the widget is not uploaded", () => {
    const slides = generateSlidesFromSections(widgetSections);
    expect(widgetsOf(slides[0])).toEqual([]);
  });
});
