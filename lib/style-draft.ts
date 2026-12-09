import type { SlideTransitionId } from "@/lib/deck-transitions";
import { TYPESET_SETTINGS, type TypographyOverride } from "@/lib/deck-typeset";

/**
 * Unsaved font and transition changes for one target: the whole deck, or one
 * slide on top of the deck. Shuffles, picks and resets change the draft; only
 * Save writes it, and Discard goes back to what is saved.
 */

/** Fonts and transition for a target. For the deck both are always set. */
export interface StyleSnapshot {
  /** Deck only: every slide drops its own transition and follows the deck. */
  clearSlideTransitions?: boolean;
  /** Deck only: every slide drops its own fonts and follows the deck. */
  clearSlideTypography?: boolean;
  transition: SlideTransitionId | undefined;
  typography: TypographyOverride | undefined;
}

export type StyleTarget = { kind: "deck" } | { kind: "slide"; slideId: string };

export interface StyleDraft {
  /** What the draft shows now. */
  current: StyleSnapshot;
  /** What is saved for the target, to tell whether the draft changes it. */
  saved: StyleSnapshot;
  target: StyleTarget;
}

export function isSameStyleTarget(a: StyleTarget, b: StyleTarget): boolean {
  if (a.kind === "deck" || b.kind === "deck") {
    return a.kind === b.kind;
  }
  return a.slideId === b.slideId;
}

export function isSameStyleSnapshot(
  a: StyleSnapshot,
  b: StyleSnapshot
): boolean {
  return (
    a.transition === b.transition &&
    Boolean(a.clearSlideTransitions) === Boolean(b.clearSlideTransitions) &&
    Boolean(a.clearSlideTypography) === Boolean(b.clearSlideTypography) &&
    TYPESET_SETTINGS.every(
      (setting) => a.typography?.[setting] === b.typography?.[setting]
    )
  );
}

export function startStyleDraft(
  target: StyleTarget,
  saved: StyleSnapshot
): StyleDraft {
  return { current: saved, saved, target };
}

/** The draft showing `next`; the same draft when nothing changes. */
export function updateStyleDraft(
  draft: StyleDraft,
  next: StyleSnapshot
): StyleDraft {
  return isSameStyleSnapshot(draft.current, next)
    ? draft
    : { ...draft, current: next };
}

/** Whether saving the draft would change what is saved. */
export function isStyleDraftDirty(draft: StyleDraft): boolean {
  return !isSameStyleSnapshot(draft.current, draft.saved);
}

interface StyledSlide {
  id: string;
  transition?: SlideTransitionId;
  typography?: TypographyOverride;
}

/** The slides with one slide's fonts and transition set to the snapshot. */
export function applyStyleToSlide<T extends StyledSlide>(
  slides: T[],
  slideId: string,
  snapshot: StyleSnapshot
): T[] {
  return slides.map((slide) =>
    slide.id === slideId
      ? {
          ...slide,
          transition: snapshot.transition,
          typography: snapshot.typography,
        }
      : slide
  );
}

/** The slides after a deck snapshot: those it resets drop their own style. */
export function applyDeckStyleToSlides<T extends StyledSlide>(
  slides: T[],
  snapshot: StyleSnapshot
): T[] {
  const { clearSlideTransitions, clearSlideTypography } = snapshot;
  if (!(clearSlideTransitions || clearSlideTypography)) {
    return slides;
  }
  return slides.map((slide) => {
    const dropTransition = clearSlideTransitions && slide.transition;
    const dropTypography = clearSlideTypography && slide.typography;
    if (!(dropTransition || dropTypography)) {
      return slide;
    }
    return {
      ...slide,
      transition: dropTransition ? undefined : slide.transition,
      typography: dropTypography ? undefined : slide.typography,
    };
  });
}

/** What a draft is for, as the user reads it: "the deck" or "Slide 3". */
export function describeStyleTarget(
  target: StyleTarget | undefined,
  slides: readonly StyledSlide[]
): string {
  if (target?.kind !== "slide") {
    return "the deck";
  }
  const index = slides.findIndex((slide) => slide.id === target.slideId);
  return index >= 0 ? `Slide ${index + 1}` : "this slide";
}
