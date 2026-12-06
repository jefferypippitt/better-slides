import { nanoid } from "nanoid";

import type { CanvasBox, SlideLayout } from "./decks";
import type { MarkdownSection } from "./sections";
import {
  createWidgetBox,
  findWidgetTagNames,
  splitSectionFrame,
} from "./widget-boxes";

/**
 * Where a generated section box sits: one body-style box filling most of the
 * slide, so the heading and its content both show and are easy to resize.
 */
const SECTION_BOX_FRAME = { x: 6, y: 8, w: 88, h: 84 } as const;

function createSectionBox(sectionId: string): CanvasBox {
  return {
    id: `box-${nanoid()}`,
    kind: "section",
    sectionId,
    textStyle: "body",
    ...SECTION_BOX_FRAME,
  };
}

/**
 * Adds a widget box for a section, under the section's box. The section box
 * is made shorter to make room when it is tall enough to share.
 */
function withWidgetBox(
  layout: CanvasBox[],
  sectionBox: CanvasBox,
  componentName: string
): CanvasBox[] {
  const frames = splitSectionFrame(sectionBox);
  const widget = createWidgetBox(
    `widget-${nanoid()}`,
    sectionBox.sectionId ?? "",
    componentName,
    frames.widget
  );
  return [
    ...layout.map((box) =>
      box.id === sectionBox.id ? { ...box, ...frames.section } : box
    ),
    widget,
  ];
}

/**
 * A new slide showing one markdown section, with a box of its own for each
 * widget it has, so widgets size apart from the section's text.
 */
export function createSectionSlide(
  sectionId: string,
  componentNames: string[] = []
): SlideLayout {
  let canvasLayout = [createSectionBox(sectionId)];
  for (const componentName of componentNames) {
    // The section box is always first; later widgets go under what is left.
    const sectionBox = canvasLayout[0];
    if (sectionBox) {
      canvasLayout = withWidgetBox(canvasLayout, sectionBox, componentName);
    }
  }
  return { id: nanoid(), canvasLayout, speakerNotes: "" };
}

/**
 * A slide for each of these sections. Uploaded widgets a section uses inline
 * (like `<Chart />`) get boxes of their own rather than sitting in the text.
 */
function createSlidesForSections(
  sectionIds: string[],
  sections: MarkdownSection[],
  widgetNames: string[]
): SlideLayout[] {
  const contentById = new Map<string, string>();
  for (const section of sections) {
    if (!contentById.has(section.id)) {
      contentById.set(section.id, section.content);
    }
  }
  return sectionIds.map((id) =>
    createSectionSlide(
      id,
      findWidgetTagNames(contentById.get(id) ?? "", widgetNames)
    )
  );
}

/**
 * Section ids come from heading text, so two sections with the same heading
 * share an id and resolve to the same content. Keep the first of each.
 */
function uniqueSectionIds(sections: MarkdownSection[]): string[] {
  return [...new Set(sections.map((section) => section.id))];
}

/** One slide per markdown section, in document order. */
export function generateSlidesFromSections(
  sections: MarkdownSection[],
  widgetNames: string[] = []
): SlideLayout[] {
  return createSlidesForSections(
    uniqueSectionIds(sections),
    sections,
    widgetNames
  );
}

function isSectionBox(box: CanvasBox): boolean {
  return (
    box.kind !== "component" &&
    box.kind !== "separator" &&
    typeof box.sectionId === "string"
  );
}

/** Ids of sections that no slide shows yet, in document order. */
export function findUnplacedSectionIds(
  slides: SlideLayout[],
  sections: MarkdownSection[]
): string[] {
  const placed = new Set<string>();
  for (const slide of slides) {
    for (const box of slide.canvasLayout) {
      if (isSectionBox(box) && box.sectionId) {
        placed.add(box.sectionId);
      }
    }
  }
  return uniqueSectionIds(sections).filter((id) => !placed.has(id));
}

/** Appends a slide for every section that no slide shows yet. */
export function appendUnplacedSectionSlides(
  slides: SlideLayout[],
  sections: MarkdownSection[],
  widgetNames: string[] = []
): SlideLayout[] {
  const missing = findUnplacedSectionIds(slides, sections);
  if (missing.length === 0) {
    return slides;
  }
  return [
    ...slides,
    ...createSlidesForSections(missing, sections, widgetNames),
  ];
}

/**
 * Gives a just-uploaded widget a box of its own on every slide that shows a
 * section using it inline (like `<Chart />`), under that section's text.
 * Slides that already have a box for it are left as they are.
 */
export function placeWidgetOnSlides(
  slides: SlideLayout[],
  sections: MarkdownSection[],
  componentName: string
): SlideLayout[] {
  const usingSections = new Set(
    sections
      .filter(
        (section) =>
          findWidgetTagNames(section.content, [componentName]).length > 0
      )
      .map((section) => section.id)
  );
  if (usingSections.size === 0) {
    return slides;
  }
  return slides.map((slide) => {
    const hasBox = slide.canvasLayout.some(
      (box) => box.kind === "component" && box.componentName === componentName
    );
    const sectionBox = slide.canvasLayout.find(
      (box) => isSectionBox(box) && usingSections.has(box.sectionId ?? "")
    );
    if (hasBox || !sectionBox) {
      return slide;
    }
    return {
      ...slide,
      canvasLayout: withWidgetBox(
        slide.canvasLayout,
        sectionBox,
        componentName
      ),
    };
  });
}
