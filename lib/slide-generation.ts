import { nanoid } from "nanoid";
import { clickStepIndexContaining } from "./click-steps";
import type { CanvasBox, SlideLayout } from "./decks";
import {
  createMarkdownImageBox,
  findMarkdownImages,
  type MarkdownImage,
} from "./image-boxes";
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

/** Width of the text column when a slide also shows markdown images. */
const IMAGE_SLIDE_TEXT_WIDTH = 50;
const IMAGE_COLUMN_GAP = 2;
const IMAGE_STACK_GAP = 2;

/**
 * Puts a section's markdown images in boxes of their own, stacked in a
 * column right of the section's text, which narrows to make room.
 */
function withImageBoxes(
  layout: CanvasBox[],
  sectionBox: CanvasBox,
  images: MarkdownImage[],
  sectionContent: string
): CanvasBox[] {
  if (images.length === 0) {
    return layout;
  }
  const { x, y, w, h } = sectionBox;
  const textWidth = Math.min(w, IMAGE_SLIDE_TEXT_WIDTH);
  const columnX = x + textWidth + IMAGE_COLUMN_GAP;
  const columnWidth = x + w - columnX;
  const imageHeight =
    (h - IMAGE_STACK_GAP * (images.length - 1)) / images.length;
  const imageBoxes = images.map((image, index) =>
    createMarkdownImageBox(
      `image-${nanoid()}`,
      sectionBox.sectionId ?? "",
      image,
      {
        x: columnX,
        y: y + index * (imageHeight + IMAGE_STACK_GAP),
        w: columnWidth,
        h: imageHeight,
      },
      clickStepIndexContaining(sectionContent, image.url)
    )
  );
  return [
    ...layout.map((box) =>
      box.id === sectionBox.id ? { ...box, w: textWidth } : box
    ),
    ...imageBoxes,
  ];
}

/**
 * A new slide showing one markdown section, with a box of its own for each
 * widget and markdown image it has, so they size apart from the text.
 */
export function createSectionSlide(
  sectionId: string,
  componentNames: string[] = [],
  images: MarkdownImage[] = [],
  sectionContent = ""
): SlideLayout {
  const firstBox = createSectionBox(sectionId);
  let canvasLayout = withImageBoxes(
    [firstBox],
    firstBox,
    images,
    sectionContent
  );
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
  return sectionIds.map((id) => {
    const content = contentById.get(id) ?? "";
    return createSectionSlide(
      id,
      findWidgetTagNames(content, widgetNames),
      findMarkdownImages(content),
      content
    );
  });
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
  // Widget and image boxes can carry the sectionId they came from too.
  return (
    (box.kind ?? "section") === "section" && typeof box.sectionId === "string"
  );
}

/** Index of the first slide that shows this section, or -1 if none does. */
export function findSlideIndexForSection(
  slides: SlideLayout[],
  sectionId: string
): number {
  return slides.findIndex((slide) =>
    slide.canvasLayout.some(
      (box) => isSectionBox(box) && box.sectionId === sectionId
    )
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
