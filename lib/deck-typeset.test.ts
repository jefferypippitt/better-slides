import { describe, expect, it } from "vitest";

import {
  coerceTypesetValue,
  DEFAULT_DECK_TYPOGRAPHY,
  type DeckTypography,
  getDeckTypographyStyle,
  getSlideFont,
  isDefaultDeckTypography,
  normalizeDeckTypography,
  normalizeTypographyOverride,
  resolveSlideTypography,
  SLIDE_FONTS,
  shuffleDeckTypography,
  type TypesetSetting,
  withoutTypographySettings,
} from "./deck-typeset";

/** Cycles through fixed fractions so shuffle results are deterministic. */
function sequence(...values: number[]): () => number {
  let index = 0;
  return () => {
    const value = values[index % values.length] ?? 0;
    index += 1;
    return value;
  };
}

describe("normalizeDeckTypography", () => {
  it("returns the defaults for missing or malformed values", () => {
    expect(normalizeDeckTypography(undefined)).toEqual(DEFAULT_DECK_TYPOGRAPHY);
    expect(normalizeDeckTypography(null)).toEqual(DEFAULT_DECK_TYPOGRAPHY);
    expect(normalizeDeckTypography("lora")).toEqual(DEFAULT_DECK_TYPOGRAPHY);
    expect(normalizeDeckTypography(["lora"])).toEqual(DEFAULT_DECK_TYPOGRAPHY);
    expect(normalizeDeckTypography({})).toEqual(DEFAULT_DECK_TYPOGRAPHY);
  });

  it("keeps valid settings and replaces invalid ones", () => {
    expect(
      normalizeDeckTypography({
        heading: "playfair-display",
        body: "comic-sans",
        mono: "fira-code",
        size: "xl",
        leading: "loose",
        flow: "huge",
        measure: "medium",
        extra: "ignored",
      })
    ).toEqual({
      heading: "playfair-display",
      body: DEFAULT_DECK_TYPOGRAPHY.body,
      mono: "fira-code",
      size: "xl",
      leading: "loose",
      flow: DEFAULT_DECK_TYPOGRAPHY.flow,
      measure: "medium",
    });
  });

  it("migrates the first version's title font to the heading", () => {
    expect(
      normalizeDeckTypography({
        title: "geist-mono",
        subtitle: "geist",
        body: "lora",
      })
    ).toEqual({
      ...DEFAULT_DECK_TYPOGRAPHY,
      heading: "geist-mono",
      body: "lora",
    });
  });

  it("prefers heading over a legacy title", () => {
    expect(
      normalizeDeckTypography({ heading: "inter", title: "lora" }).heading
    ).toBe("inter");
  });

  it("rejects values that would inject CSS", () => {
    expect(
      normalizeDeckTypography({ heading: "x);position:fixed;(" }).heading
    ).toBe(DEFAULT_DECK_TYPOGRAPHY.heading);
  });
});

describe("coerceTypesetValue", () => {
  it("accepts only values listed for that setting", () => {
    expect(coerceTypesetValue("size", "l")).toBe("l");
    expect(coerceTypesetValue("size", "loose")).toBeNull();
    expect(coerceTypesetValue("heading", "lora")).toBe("lora");
    expect(coerceTypesetValue("heading", 3)).toBeNull();
  });
});

describe("getDeckTypographyStyle", () => {
  it("sets a CSS variable for every setting", () => {
    expect(
      getDeckTypographyStyle({
        heading: "lora",
        body: "inter",
        mono: "geist-mono",
        size: "l",
        leading: "tight",
        flow: "airy",
        measure: "medium",
      })
    ).toEqual({
      "--slide-font-heading": "var(--font-slide-lora)",
      "--slide-font-body": "var(--font-slide-inter)",
      "--slide-font-mono": "var(--font-mono)",
      "--slide-text-scale": "1.15",
      "--slide-leading": "1.25",
      "--slide-flow": "1.5em",
      "--slide-measure": "40ch",
    });
  });
});

describe("shuffleDeckTypography", () => {
  it("keeps locked settings", () => {
    const current: DeckTypography = {
      ...DEFAULT_DECK_TYPOGRAPHY,
      heading: "lora",
      size: "xl",
    };
    const locked = new Set<TypesetSetting>(["heading", "size"]);
    for (const seed of [0, 0.3, 0.6, 0.99]) {
      const next = shuffleDeckTypography(current, locked, sequence(seed));
      expect(next.heading).toBe("lora");
      expect(next.size).toBe("xl");
    }
  });

  it("uses mono fonts only for code and never a display face for body", () => {
    for (const seed of [0, 0.15, 0.35, 0.55, 0.75, 0.95]) {
      const next = shuffleDeckTypography(
        DEFAULT_DECK_TYPOGRAPHY,
        new Set(),
        sequence(seed)
      );
      expect(getSlideFont(next.mono).category).toBe("mono");
      expect(getSlideFont(next.heading).category).not.toBe("mono");
      expect(getSlideFont(next.body).category).not.toBe("mono");
      expect(next.body).not.toBe("playfair-display");
      expect(normalizeDeckTypography(next)).toEqual(next);
    }
  });
});

describe("SLIDE_FONTS", () => {
  it("offers sans, serif and mono fonts with unique ids", () => {
    const ids = SLIDE_FONTS.map((font) => font.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const category of ["sans", "serif", "mono"]) {
      expect(SLIDE_FONTS.some((font) => font.category === category)).toBe(true);
    }
  });

  it("reports whether typography is the default", () => {
    expect(isDefaultDeckTypography(DEFAULT_DECK_TYPOGRAPHY)).toBe(true);
    expect(
      isDefaultDeckTypography({ ...DEFAULT_DECK_TYPOGRAPHY, flow: "airy" })
    ).toBe(false);
  });
});

describe("per-slide typography overrides", () => {
  it("keeps only valid settings and drops empty overrides", () => {
    expect(
      normalizeTypographyOverride({ heading: "lora", size: "huge", x: 1 })
    ).toEqual({ heading: "lora" });
    expect(normalizeTypographyOverride({ size: "huge" })).toBeUndefined();
    expect(normalizeTypographyOverride(undefined)).toBeUndefined();
    expect(normalizeTypographyOverride(["lora"])).toBeUndefined();
  });

  it("layers a slide's settings over the deck's", () => {
    const deck: DeckTypography = { ...DEFAULT_DECK_TYPOGRAPHY, body: "inter" };
    expect(resolveSlideTypography(deck, undefined)).toBe(deck);
    expect(resolveSlideTypography(deck, { heading: "lora" })).toEqual({
      ...deck,
      heading: "lora",
    });
  });

  it("removes settings so they follow the deck again", () => {
    expect(
      withoutTypographySettings({ heading: "lora", size: "l" }, ["size"])
    ).toEqual({ heading: "lora" });
    expect(
      withoutTypographySettings({ heading: "lora" }, ["heading"])
    ).toBeUndefined();
    expect(withoutTypographySettings(undefined, ["heading"])).toBeUndefined();
  });
});
