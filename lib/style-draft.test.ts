import { describe, expect, it } from "vitest";

import { DEFAULT_DECK_TYPOGRAPHY } from "./deck-typeset";
import {
  applyDeckStyleToSlides,
  applyStyleToSlide,
  describeStyleTarget,
  isSameStyleTarget,
  isStyleDraftDirty,
  type StyleSnapshot,
  startStyleDraft,
  updateStyleDraft,
} from "./style-draft";

const saved: StyleSnapshot = {
  transition: "fade",
  typography: DEFAULT_DECK_TYPOGRAPHY,
};

const slides = [
  { id: "a", transition: "zoom" as const },
  { id: "b", typography: { heading: "lora" as const } },
  { id: "c" },
];

describe("style draft", () => {
  it("starts clean on the saved style", () => {
    const draft = startStyleDraft({ kind: "deck" }, saved);
    expect(draft.current).toBe(saved);
    expect(isStyleDraftDirty(draft)).toBe(false);
  });

  it("is dirty until it matches the saved style again", () => {
    let draft = startStyleDraft({ kind: "deck" }, saved);
    draft = updateStyleDraft(draft, {
      ...saved,
      typography: { ...DEFAULT_DECK_TYPOGRAPHY, heading: "lora" },
    });
    expect(isStyleDraftDirty(draft)).toBe(true);
    draft = updateStyleDraft(draft, { ...saved });
    expect(isStyleDraftDirty(draft)).toBe(false);
  });

  it("counts clearing the slides' own style as a change", () => {
    const draft = updateStyleDraft(startStyleDraft({ kind: "deck" }, saved), {
      ...saved,
      clearSlideTypography: true,
    });
    expect(isStyleDraftDirty(draft)).toBe(true);
  });

  it("returns the same draft when nothing changes", () => {
    const draft = startStyleDraft({ kind: "deck" }, saved);
    expect(updateStyleDraft(draft, { ...saved })).toBe(draft);
  });

  it("compares targets by kind and slide", () => {
    expect(isSameStyleTarget({ kind: "deck" }, { kind: "deck" })).toBe(true);
    expect(
      isSameStyleTarget({ kind: "slide", slideId: "a" }, { kind: "deck" })
    ).toBe(false);
    expect(
      isSameStyleTarget(
        { kind: "slide", slideId: "a" },
        { kind: "slide", slideId: "b" }
      )
    ).toBe(false);
  });
});

describe("applying a draft to slides", () => {
  it("sets only the target slide's fonts and transition", () => {
    const next = applyStyleToSlide(slides, "b", {
      transition: "wipe",
      typography: undefined,
    });
    expect(next[0]).toBe(slides[0]);
    expect(next[1]).toEqual({
      id: "b",
      transition: "wipe",
      typography: undefined,
    });
  });

  it("drops only the style a deck reset clears", () => {
    expect(applyDeckStyleToSlides(slides, saved)).toBe(slides);
    const next = applyDeckStyleToSlides(slides, {
      ...saved,
      clearSlideTypography: true,
    });
    expect(next[0]).toBe(slides[0]);
    expect(next[1]?.typography).toBeUndefined();
    expect(next[2]).toBe(slides[2]);
  });

  it("names the deck or the slide by position", () => {
    expect(describeStyleTarget(undefined, slides)).toBe("the deck");
    expect(describeStyleTarget({ kind: "deck" }, slides)).toBe("the deck");
    expect(describeStyleTarget({ kind: "slide", slideId: "b" }, slides)).toBe(
      "Slide 2"
    );
  });
});
