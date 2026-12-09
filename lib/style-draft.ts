import {
  isSameShaderSettings,
  type ShaderSettings,
  type SlideShaderId,
} from "@/lib/deck-shaders";
import type { SlideTransitionId } from "@/lib/deck-transitions";
import { TYPESET_SETTINGS, type TypographyOverride } from "@/lib/deck-typeset";

/**
 * Unsaved font, transition and shader changes for one target: the whole deck, or one
 * slide on top of the deck. Shuffles, picks and resets change the draft; only
 * Save writes it, and Discard goes back to what is saved.
 */

/** Fonts, transition and shader for a target. For the deck all are set. */
export interface StyleSnapshot {
  /** Deck only: every slide drops its own shader and follows the deck. */
  clearSlideShaders?: boolean;
  /** Deck only: every slide drops its own transition and follows the deck. */
  clearSlideTransitions?: boolean;
  /** Deck only: every slide drops its own fonts and follows the deck. */
  clearSlideTypography?: boolean;
  shader: SlideShaderId | undefined;
  /** The shader playground's settings for this target. */
  shaderSettings: ShaderSettings | undefined;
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
    a.shader === b.shader &&
    isSameShaderSettings(a.shaderSettings, b.shaderSettings) &&
    Boolean(a.clearSlideTransitions) === Boolean(b.clearSlideTransitions) &&
    Boolean(a.clearSlideShaders) === Boolean(b.clearSlideShaders) &&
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
  shader?: SlideShaderId;
  shaderSettings?: ShaderSettings;
  transition?: SlideTransitionId;
  typography?: TypographyOverride;
}

/** The slides with one slide's fonts, transition and shader set to the snapshot. */
export function applyStyleToSlide<T extends StyledSlide>(
  slides: T[],
  slideId: string,
  snapshot: StyleSnapshot
): T[] {
  return slides.map((slide) =>
    slide.id === slideId
      ? {
          ...slide,
          shader: snapshot.shader,
          shaderSettings: snapshot.shaderSettings,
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
  const { clearSlideShaders, clearSlideTransitions, clearSlideTypography } =
    snapshot;
  if (!(clearSlideTransitions || clearSlideTypography || clearSlideShaders)) {
    return slides;
  }
  return slides.map((slide) => {
    const dropTransition = clearSlideTransitions && slide.transition;
    const dropTypography = clearSlideTypography && slide.typography;
    const dropShader = clearSlideShaders && slide.shader;
    if (!(dropTransition || dropTypography || dropShader)) {
      return slide;
    }
    return {
      ...slide,
      shader: dropShader ? undefined : slide.shader,
      shaderSettings: dropShader ? undefined : slide.shaderSettings,
      transition: dropTransition ? undefined : slide.transition,
      typography: dropTypography ? undefined : slide.typography,
    };
  });
}
