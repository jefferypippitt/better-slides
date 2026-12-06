import type { CanvasBox } from "./decks";

type Frame = Pick<CanvasBox, "x" | "y" | "w" | "h">;

/** A section box at least this tall is split so the widget sits under it. */
const MIN_SPLIT_HEIGHT = 40;
/** Share of a split section box kept for the heading and text. */
const SECTION_SHARE = 0.3;
/** Space between the section box and the widget box, in % of the slide. */
const SPLIT_GAP = 2;
/** Where a widget goes when its section box is too small to split. */
const FLOATING_WIDGET_FRAME: Frame = { x: 20, y: 30, w: 60, h: 50 };

/**
 * Frames for a section box and the widget placed with it: a tall section box
 * keeps its top part and the widget fills the rest below; a short one is
 * left alone and the widget floats in the middle of the slide.
 */
export function splitSectionFrame({ x, y, w, h }: Frame): {
  section: Frame;
  widget: Frame;
} {
  if (h < MIN_SPLIT_HEIGHT) {
    return { section: { x, y, w, h }, widget: FLOATING_WIDGET_FRAME };
  }
  const sectionHeight = Math.round(h * SECTION_SHARE);
  return {
    section: { x, y, w, h: sectionHeight },
    widget: {
      x,
      y: y + sectionHeight + SPLIT_GAP,
      w,
      h: h - sectionHeight - SPLIT_GAP,
    },
  };
}

/**
 * A widget box of its own, so it moves and resizes apart from the section's
 * text. `sectionId` records which section it was attached from.
 */
export function createWidgetBox(
  id: string,
  sectionId: string | undefined,
  componentName: string,
  frame: Frame
): CanvasBox {
  return {
    id,
    kind: "component",
    ...(sectionId ? { sectionId } : {}),
    componentName,
    ...frame,
  };
}

/** Names of the widgets a slide shows in boxes of their own. */
export function getWidgetBoxNames(boxes: CanvasBox[]): string[] {
  const names = new Set<string>();
  for (const box of boxes) {
    const name = box.componentName?.trim();
    if (box.kind === "component" && name) {
      names.add(name);
    }
  }
  return [...names].sort();
}

const REGEX_SPECIAL_CHARS = /[.*+?^${}()|[\]\\]/g;
/** A capitalized JSX tag, like `<Chart` in `<Chart />`. */
const COMPONENT_TAG_RE = /<([A-Z][A-Za-z0-9]*)(?=[\s/>])/g;
/** Fenced and inline code, whose tags are shown as text, not rendered. */
const CODE_RE = /```[\s\S]*?```|`[^`\n]*`/g;

/**
 * Components the markdown uses (like `<Chart />`) that are not in `known`:
 * widgets still to upload. Tags inside code are ignored.
 */
export function findMissingWidgetNames(mdx: string, known: string[]): string[] {
  const knownSet = new Set(known);
  const missing = new Set<string>();
  for (const match of mdx.replace(CODE_RE, "").matchAll(COMPONENT_TAG_RE)) {
    const name = match[1];
    if (name && !knownSet.has(name)) {
      missing.add(name);
    }
  }
  return [...missing];
}

/** Which of these widgets the markdown uses inline, e.g. `<Chart />`. */
export function findWidgetTagNames(mdx: string, names: string[]): string[] {
  return names.filter((name) => {
    const tag = name.replace(REGEX_SPECIAL_CHARS, "\\$&");
    return new RegExp(`<${tag}(?=[\\s/>])`).test(mdx);
  });
}

/**
 * Removes inline uses of these widgets (`<Name />` or `<Name>…</Name>`) from
 * a section's markdown. A widget that has its own box on the slide is drawn
 * there, so drawing it again inside the section's text would duplicate it.
 */
export function removeWidgetTags(mdx: string, names: string[]): string {
  let result = mdx;
  for (const name of names) {
    const tag = name.replace(REGEX_SPECIAL_CHARS, "\\$&");
    result = result
      .replace(new RegExp(`<${tag}(?:\\s[^>]*)?/>`, "g"), "")
      .replace(new RegExp(`<${tag}(?:\\s[^>]*)?>[\\s\\S]*?</${tag}>`, "g"), "");
  }
  return result.trim();
}

function isSectionBox(box: CanvasBox): boolean {
  return (box.kind ?? "section") === "section";
}

/**
 * Older decks kept an attached widget inside its section box, where it could
 * not be moved or sized apart from the text (and the presented slide never
 * showed it). This splits each one out into its own widget box.
 */
export function splitAttachedWidgets(boxes: CanvasBox[]): CanvasBox[] {
  return boxes.flatMap((box) => {
    const componentName = box.componentName?.trim();
    if (!(isSectionBox(box) && componentName && box.sectionId)) {
      return [box];
    }
    const frames = splitSectionFrame(box);
    return [
      { ...box, componentName: undefined, ...frames.section },
      createWidgetBox(
        `${box.id}-widget`,
        box.sectionId,
        componentName,
        frames.widget
      ),
    ];
  });
}

/** Drag data type for an uploaded widget dragged onto the canvas. */
export const WIDGET_DRAG_TYPE = "application/x-better-slides-widget";

/** Size of a widget box added to the canvas, in % of the slide. */
export const WIDGET_BOX_SIZE = { w: 40, h: 50 } as const;
