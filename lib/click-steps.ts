import type { CanvasBox, SlideLayout } from "@/lib/decks";
import { getImageBoxUrls, removeMarkdownImages } from "@/lib/image-boxes";
import {
  getSectionBody,
  type MarkdownSection,
  parseMarkdownSections,
} from "@/lib/sections";
import { getWidgetBoxNames, removeWidgetTags } from "@/lib/widget-boxes";

/**
 * A line that is only this marker splits a slide into click steps.
 * The next key reveals the following step before it advances the deck.
 * Inside a fenced code block the line is ordinary text.
 */
export const CLICK_STEP_MARKER = "+++";

const OPEN_FENCE_RE = /^(```+|~~~+)(.*)$/;
const CLOSE_FENCE_RE = /^(```+|~~~+)\s*$/;

export interface ClickPosition {
  /** 1-based slide number, matching the present URL. */
  slide: number;
  /** 0-based step. Step 0 is what is on screen before the first click. */
  step: number;
}

export type ClickDirection = "next" | "prev";

/** The pieces of a slide, in reveal order. A trailing marker adds nothing. */
export function splitClickSteps(source: string): string[] {
  const lines = source.split("\n");
  const parts: string[] = [];
  let current: string[] = [];
  let fence: "`" | "~" | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (fence === null) {
      const open = OPEN_FENCE_RE.exec(trimmed);
      if (open) {
        fence = open[1][0] === "~" ? "~" : "`";
        current.push(line);
        continue;
      }
    } else {
      const close = CLOSE_FENCE_RE.exec(trimmed);
      if (close?.[1][0] === fence) {
        fence = null;
        current.push(line);
        continue;
      }
    }

    if (fence === null && trimmed === CLICK_STEP_MARKER) {
      parts.push(current.join("\n").trim());
      current = [];
      continue;
    }
    current.push(line);
  }

  parts.push(current.join("\n").trim());
  while (parts.length > 1 && parts.at(-1) === "") {
    parts.pop();
  }
  return parts.length > 0 ? parts : [""];
}

/**
 * Which beat contains `needle`, or 0 when it is in the first beat or missing.
 * Image boxes use this so a picture after +++ waits for that click.
 */
export function clickStepIndexContaining(
  source: string,
  needle: string
): number {
  if (!needle) {
    return 0;
  }
  const index = splitClickSteps(source).findIndex((part) =>
    part.includes(needle)
  );
  return index < 0 ? 0 : index;
}

/** How many clicks this slide takes, including the first beat already visible. */
export function clickStepCount(source: string): number {
  return Math.max(1, splitClickSteps(source).length);
}

/**
 * The same markdown with the markers removed, for the editor preview, where
 * every beat is visible while you write.
 */
export function joinClickSteps(source: string): string {
  return splitClickSteps(source)
    .filter((part) => part.length > 0)
    .join("\n\n");
}

/** The note for the beat on screen. A note without markers is shown whole. */
export function noteForClickStep(
  note: string | null,
  step: number
): string | null {
  if (!note) {
    return null;
  }
  const parts = splitClickSteps(note);
  if (parts.length <= 1) {
    return note;
  }
  const bounded = Math.min(Math.max(step, 0), parts.length - 1);
  return parts[bounded] || null;
}

/**
 * The next position, or null at either end of the deck.
 * `stepsPerSlide[i]` is how many beats slide i + 1 has.
 */
export function advanceClickPosition(
  position: ClickPosition,
  direction: ClickDirection,
  stepsPerSlide: readonly number[]
): ClickPosition | null {
  const total = stepsPerSlide.length;
  if (total === 0) {
    return null;
  }
  const slide = Math.min(Math.max(position.slide, 1), total);
  const steps = Math.max(1, stepsPerSlide[slide - 1] ?? 1);
  const step = Math.min(Math.max(position.step, 0), steps - 1);

  switch (direction) {
    case "next": {
      if (step < steps - 1) {
        return { slide, step: step + 1 };
      }
      if (slide >= total) {
        return null;
      }
      return { slide: slide + 1, step: 0 };
    }
    case "prev": {
      if (step > 0) {
        return { slide, step: step - 1 };
      }
      if (slide <= 1) {
        return null;
      }
      const previousSteps = Math.max(1, stepsPerSlide[slide - 2] ?? 1);
      return { slide: slide - 1, step: previousSteps - 1 };
    }
    default: {
      const unreachable: never = direction;
      return unreachable;
    }
  }
}

/** One count per slide, at least `total` long, so navigation can pad a short list. */
export function stepCountsForSlides(
  counts: readonly number[],
  total: number
): number[] {
  const next = counts
    .slice(0, Math.max(total, 0))
    .map((count) => Math.max(1, count));
  while (next.length < total) {
    next.push(1);
  }
  return next;
}

function sectionById(
  sections: MarkdownSection[]
): Map<string, MarkdownSection> {
  const byId = new Map<string, MarkdownSection>();
  for (const [index, section] of sections.entries()) {
    byId.set(section.id, section);
    byId.set(`s${index}-${section.id.slice(0, 30)}`, section);
  }
  return byId;
}

/** The markdown a body box actually presents, after boxes take their widgets and images. */
function presentedSectionBody(
  section: MarkdownSection,
  boxes: readonly CanvasBox[]
): string {
  return removeMarkdownImages(
    removeWidgetTags(getSectionBody(section), getWidgetBoxNames([...boxes])),
    getImageBoxUrls([...boxes])
  );
}

/**
 * Beats per slide. A markdown deck counts markers in each section. A canvas
 * deck counts them in each body box, and a slide takes the most of its boxes.
 */
export function getDeckClickStepCounts(deck: {
  mdx: string;
  slides: readonly Pick<SlideLayout, "canvasLayout">[];
}): number[] {
  const sections = parseMarkdownSections(deck.mdx);
  if (deck.slides.length === 0) {
    const counts = sections.map((section) => clickStepCount(section.content));
    return counts.length > 0 ? counts : [1];
  }

  const byId = sectionById(sections);
  return deck.slides.map((slide) => {
    let steps = 1;
    for (const box of slide.canvasLayout) {
      if (typeof box.step === "number" && box.step > 0) {
        steps = Math.max(steps, box.step + 1);
      }
      const kind = box.kind ?? "section";
      if (kind !== "section" || (box.textStyle ?? "body") !== "body") {
        continue;
      }
      const section = box.sectionId ? byId.get(box.sectionId) : undefined;
      if (!section) {
        continue;
      }
      steps = Math.max(
        steps,
        clickStepCount(presentedSectionBody(section, slide.canvasLayout))
      );
    }
    return steps;
  });
}
