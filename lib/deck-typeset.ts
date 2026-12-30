import type { CSSProperties } from "react";

/*
 * Deck typography, modelled on shadcn Typeset (https://ui.shadcn.com/typeset):
 * three font roles tied to markdown elements (headings, body text, code) plus
 * size and rhythm controls. Every setting becomes a CSS variable on the slide
 * frame, read by the slide text classes below and by the `.typeset-slide`
 * preset in app/globals.css.
 *
 * This file is the single source of truth for what each setting accepts: the
 * types, normalization, the sidebar pickers and shuffle all read from here.
 */

// ── Fonts ───────────────────────────────────────────────────────────────────

export type SlideFontCategory = "sans" | "serif" | "mono";

export interface SlideFontOption {
  category: SlideFontCategory;
  /**
   * CSS custom property holding the font-family stack. Each one is declared by
   * a `next/font` loader in `app/fonts.ts`; keep the two lists in sync.
   */
  cssVar: string;
  /** Display faces read poorly as running text, so shuffle never uses them for body. */
  displayOnly?: boolean;
  id: string;
  label: string;
}

export const SLIDE_FONTS = [
  { id: "geist", label: "Geist", category: "sans", cssVar: "--font-sans" },
  {
    id: "inter",
    label: "Inter",
    category: "sans",
    cssVar: "--font-slide-inter",
  },
  {
    id: "dm-sans",
    label: "DM Sans",
    category: "sans",
    cssVar: "--font-slide-dm-sans",
  },
  {
    id: "space-grotesk",
    label: "Space Grotesk",
    category: "sans",
    cssVar: "--font-slide-space-grotesk",
  },
  {
    id: "lora",
    label: "Lora",
    category: "serif",
    cssVar: "--font-slide-lora",
  },
  {
    id: "playfair-display",
    label: "Playfair Display",
    category: "serif",
    cssVar: "--font-slide-playfair-display",
    displayOnly: true,
  },
  {
    id: "source-serif",
    label: "Source Serif",
    category: "serif",
    cssVar: "--font-slide-source-serif",
  },
  {
    id: "geist-mono",
    label: "Geist Mono",
    category: "mono",
    cssVar: "--font-mono",
  },
  {
    id: "jetbrains-mono",
    label: "JetBrains Mono",
    category: "mono",
    cssVar: "--font-slide-jetbrains-mono",
  },
  {
    id: "fira-code",
    label: "Fira Code",
    category: "mono",
    cssVar: "--font-slide-fira-code",
  },
] as const satisfies readonly SlideFontOption[];

export type SlideFont = (typeof SLIDE_FONTS)[number];
export type SlideFontId = SlideFont["id"];

export const SLIDE_FONT_CATEGORIES: readonly {
  label: string;
  value: SlideFontCategory;
}[] = [
  { value: "sans", label: "Sans" },
  { value: "serif", label: "Serif" },
  { value: "mono", label: "Mono" },
];

// ── Size and rhythm options ─────────────────────────────────────────────────

/** Multiplies every slide text size, so boxes keep their relative scale. */
export const TYPESET_SIZES = [
  { value: "s", label: "Small", scale: "0.85" },
  { value: "m", label: "Medium", scale: "1" },
  { value: "l", label: "Large", scale: "1.15" },
  { value: "xl", label: "X-Large", scale: "1.3" },
] as const;

/** Line height of body text. Slides run tighter than Typeset's article values. */
export const TYPESET_LEADINGS = [
  { value: "tight", label: "Tight (1.25)", css: "1.25" },
  { value: "regular", label: "Regular (1.45)", css: "1.45" },
  { value: "loose", label: "Loose (1.7)", css: "1.7" },
] as const;

/**
 * Vertical rhythm: the gap between a section's heading and its body, between
 * blocks (paragraphs, lists, quotes, code), and half of it between list items.
 */
export const TYPESET_FLOWS = [
  { value: "compact", label: "Compact (0.4em)", css: "0.4em" },
  { value: "regular", label: "Regular (0.75em)", css: "0.75em" },
  { value: "airy", label: "Airy (1.5em)", css: "1.5em" },
] as const;

/**
 * Longest line body text may run to. Slide body text is small, so these are
 * shorter than Typeset's article measures (60–90ch): a default 40%-wide box
 * holds about 45ch, so wider caps would rarely change anything.
 */
export const TYPESET_MEASURES = [
  { value: "none", label: "None", css: "none" },
  { value: "narrow", label: "Narrow (30ch)", css: "30ch" },
  { value: "medium", label: "Medium (40ch)", css: "40ch" },
  { value: "wide", label: "Wide (55ch)", css: "55ch" },
] as const;

export type TypesetSize = (typeof TYPESET_SIZES)[number]["value"];
export type TypesetLeading = (typeof TYPESET_LEADINGS)[number]["value"];
export type TypesetFlow = (typeof TYPESET_FLOWS)[number]["value"];
export type TypesetMeasure = (typeof TYPESET_MEASURES)[number]["value"];

// ── Deck typography ─────────────────────────────────────────────────────────

export interface DeckTypography {
  /** Paragraphs, lists, quotes and body-style text boxes. */
  body: SlideFontId;
  flow: TypesetFlow;
  /** Section headings, title and subtitle text, and headings in markdown. */
  heading: SlideFontId;
  leading: TypesetLeading;
  measure: TypesetMeasure;
  /** Inline code and code blocks. */
  mono: SlideFontId;
  size: TypesetSize;
}

export type TypesetSetting = keyof DeckTypography;
export type TypesetFontRole = "heading" | "body" | "mono";

export const TYPESET_FONT_ROLES: readonly {
  label: string;
  value: TypesetFontRole;
}[] = [
  { value: "heading", label: "Heading" },
  { value: "body", label: "Body" },
  { value: "mono", label: "Mono" },
];

/** Matches how slides looked before typography was configurable. */
export const DEFAULT_DECK_TYPOGRAPHY: DeckTypography = {
  heading: "geist",
  body: "geist",
  mono: "geist-mono",
  size: "m",
  leading: "regular",
  flow: "regular",
  measure: "none",
};

const SETTING_VALUES: { [K in TypesetSetting]: readonly string[] } = {
  heading: SLIDE_FONTS.map((font) => font.id),
  body: SLIDE_FONTS.map((font) => font.id),
  mono: SLIDE_FONTS.map((font) => font.id),
  size: TYPESET_SIZES.map((option) => option.value),
  leading: TYPESET_LEADINGS.map((option) => option.value),
  flow: TYPESET_FLOWS.map((option) => option.value),
  measure: TYPESET_MEASURES.map((option) => option.value),
};

export const TYPESET_SETTINGS = Object.keys(SETTING_VALUES) as TypesetSetting[];

/** Narrows a raw value to the setting's allowed values, or null if invalid. */
export function coerceTypesetValue<K extends TypesetSetting>(
  setting: K,
  value: unknown
): DeckTypography[K] | null {
  return typeof value === "string" && SETTING_VALUES[setting].includes(value)
    ? (value as DeckTypography[K])
    : null;
}

/**
 * Accepts anything read from the database or sent by a client and returns a
 * complete typography object: unknown keys are dropped and invalid values
 * fall back to the default. Decks saved by the first version of this feature
 * stored `{ title, subtitle, body }`; their title font becomes the heading.
 */
export function normalizeDeckTypography(value: unknown): DeckTypography {
  const raw =
    typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const source: Record<string, unknown> = {
    ...raw,
    heading: raw.heading ?? raw.title,
  };
  const result = { ...DEFAULT_DECK_TYPOGRAPHY };
  for (const setting of TYPESET_SETTINGS) {
    const coerced = coerceTypesetValue(setting, source[setting]);
    if (coerced !== null) {
      (result as Record<TypesetSetting, string>)[setting] = coerced;
    }
  }
  return result;
}

export function isDefaultDeckTypography(typography: DeckTypography): boolean {
  return TYPESET_SETTINGS.every(
    (setting) => typography[setting] === DEFAULT_DECK_TYPOGRAPHY[setting]
  );
}

// ── Per-slide overrides ─────────────────────────────────────────────────────
// A slide can set any of the deck's settings for itself. Settings it does not
// set follow the deck, so changing the deck still updates those.

export type TypographyOverride = Partial<DeckTypography>;

/**
 * Keeps only valid settings from a stored or client-sent override. Returns
 * undefined when nothing valid is left, so slides without overrides stay bare.
 */
export function normalizeTypographyOverride(
  value: unknown
): TypographyOverride | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return;
  }
  const raw = value as Record<string, unknown>;
  const result: Record<string, string> = {};
  for (const setting of TYPESET_SETTINGS) {
    const coerced = coerceTypesetValue(setting, raw[setting]);
    if (coerced !== null) {
      result[setting] = coerced;
    }
  }
  return Object.keys(result).length > 0
    ? (result as TypographyOverride)
    : undefined;
}

/** The typography a slide renders with: the deck's, then the slide's own. */
export function resolveSlideTypography(
  deck: DeckTypography,
  override: TypographyOverride | undefined
): DeckTypography {
  return override ? { ...deck, ...override } : deck;
}

/** Returns the override without the given settings, or undefined if empty. */
export function withoutTypographySettings(
  override: TypographyOverride | undefined,
  settings: readonly TypesetSetting[]
): TypographyOverride | undefined {
  if (!override) {
    return;
  }
  const next: Record<string, string> = { ...override };
  for (const setting of settings) {
    delete next[setting];
  }
  return normalizeTypographyOverride(next);
}

// ── Lookups ─────────────────────────────────────────────────────────────────

const FONTS_BY_ID = new Map<string, SlideFont>(
  SLIDE_FONTS.map((font) => [font.id, font])
);

export function getSlideFont(id: SlideFontId): SlideFont {
  return FONTS_BY_ID.get(id) ?? SLIDE_FONTS[0];
}

export function getSlideFontFamily(id: SlideFontId): string {
  return `var(${getSlideFont(id).cssVar})`;
}

function findOption<T extends { value: string }>(
  options: readonly T[],
  value: string
): T {
  return options.find((option) => option.value === value) ?? options[0];
}

export function getTypesetSizeOption(value: TypesetSize) {
  return findOption(TYPESET_SIZES, value);
}

export function getTypesetLeadingOption(value: TypesetLeading) {
  return findOption(TYPESET_LEADINGS, value);
}

export function getTypesetFlowOption(value: TypesetFlow) {
  return findOption(TYPESET_FLOWS, value);
}

export function getTypesetMeasureOption(value: TypesetMeasure) {
  return findOption(TYPESET_MEASURES, value);
}

/**
 * CSS variables for a slide frame. Values only ever come from the option
 * lists above, never from user text, so they are safe in an inline style.
 */
export function getDeckTypographyStyle(
  typography: DeckTypography
): CSSProperties {
  return {
    "--slide-font-heading": getSlideFontFamily(typography.heading),
    "--slide-font-body": getSlideFontFamily(typography.body),
    "--slide-font-mono": getSlideFontFamily(typography.mono),
    "--slide-text-scale": getTypesetSizeOption(typography.size).scale,
    "--slide-leading": getTypesetLeadingOption(typography.leading).css,
    "--slide-flow": getTypesetFlowOption(typography.flow).css,
    "--slide-measure": getTypesetMeasureOption(typography.measure).css,
  } as CSSProperties;
}

// ── Shuffle ─────────────────────────────────────────────────────────────────

function randomItem<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)] ?? items[0];
}

/**
 * Random typography in the spirit of Typeset's shuffle: headings take any
 * non-mono font, body text a non-mono font that reads well at length, and
 * code a mono font. Locked settings keep their current value.
 */
export function shuffleDeckTypography(
  current: DeckTypography,
  locked: ReadonlySet<TypesetSetting>,
  random: () => number = Math.random
): DeckTypography {
  const proportional = SLIDE_FONTS.filter((font) => font.category !== "mono");
  const next: DeckTypography = {
    heading: randomItem(proportional, random).id,
    body: randomItem(
      proportional.filter((font) => !("displayOnly" in font)),
      random
    ).id,
    mono: randomItem(
      SLIDE_FONTS.filter((font) => font.category === "mono"),
      random
    ).id,
    size: randomItem(TYPESET_SIZES, random).value,
    leading: randomItem(TYPESET_LEADINGS, random).value,
    flow: randomItem(TYPESET_FLOWS, random).value,
    measure: randomItem(TYPESET_MEASURES, random).value,
  };
  for (const setting of locked) {
    (next as Record<TypesetSetting, string>)[setting] = current[setting];
  }
  return next;
}

// ── Slide text classes ──────────────────────────────────────────────────────
// Shared by the editor canvas and the present page so both render the same.

/** Box text styles set the size; the font follows the deck's roles. */
export type SlideTextStyle = "title" | "subtitle" | "body";

export const SLIDE_TEXT_STYLE_CLASSES: Record<SlideTextStyle, string> = {
  title:
    "font-(family-name:--slide-font-heading) text-[length:calc(clamp(2rem,6cqw,6rem)*var(--slide-text-scale,1))] font-bold leading-[0.95] tracking-tight",
  subtitle:
    "font-(family-name:--slide-font-heading) text-[length:calc(clamp(1.25rem,3.5cqw,2.8rem)*var(--slide-text-scale,1))] font-semibold leading-tight tracking-tight",
  body: "font-(family-name:--slide-font-body) text-[length:calc(clamp(1rem,2cqw,1.5rem)*var(--slide-text-scale,1))] font-medium leading-snug tracking-normal",
};

/** The heading line above the markdown in a body-style section box. */
export const SLIDE_SECTION_HEADING_CLASSES =
  "font-(family-name:--slide-font-heading) text-[length:calc(clamp(1rem,2cqw,1.5rem)*var(--slide-text-scale,1))] font-semibold leading-tight";

/**
 * A slide that is all markdown (no canvas boxes): text from the top left, at
 * the spot a generated section box puts it (SECTION_BOX_FRAME in
 * lib/slide-generation.ts, plus the box's padding). Everything scales with the
 * slide. Shared by present mode and the landing page's slides.
 */
export const SLIDE_MARKDOWN_LAYOUT_CLASSES =
  "relative flex h-full w-full flex-col justify-start gap-(--slide-flow) px-[7cqw] py-[5.4cqw] text-left text-[2.6cqw]";

/** Markdown under a section heading; typeset styles the elements inside. */
export const SLIDE_MARKDOWN_BODY_CLASSES =
  "typeset typeset-slide max-w-(--slide-measure) text-[length:calc(clamp(0.85rem,1.5cqw,1.2rem)*var(--slide-text-scale,1))] text-muted-foreground";
