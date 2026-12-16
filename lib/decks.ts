import { and, eq, inArray } from "drizzle-orm";
import { nanoid } from "nanoid";
import { UserFacingError } from "./action-result";
import { type CornerRadius, isCornerRadius } from "./corner-radius";
import { db } from "./db";
import { deck as deckTable, deckWidget as deckWidgetTable } from "./db/schema";
import { DECK_LIMIT_MESSAGE, MAX_DECKS_PER_USER } from "./deck-limits";
import {
  normalizeShaderSettings,
  normalizeShaderSettingsOverride,
  normalizeSlideShader,
  normalizeSlideShaderOverride,
  type ShaderSettings,
  type SlideShaderId,
} from "./deck-shaders";
import {
  normalizeSlideTransition,
  normalizeSlideTransitionOverride,
  type SlideTransitionId,
} from "./deck-transitions";
import {
  type DeckTypography,
  normalizeDeckTypography,
  normalizeTypographyOverride,
  type TypographyOverride,
} from "./deck-typeset";
import { toSafeHttpUrl } from "./safe-url";
import { SHAPE_TYPES, type ShapeType } from "./shapes";
import { isHexColor } from "./text-color";
import { splitAttachedWidgets } from "./widget-boxes";

export interface CanvasBox {
  componentName?: string;
  /** Corner rounding for image boxes; unset means "none". */
  cornerRadius?: CornerRadius;
  customQrUrl?: string;
  h: number;
  id: string;
  /** Alt text for image boxes made from a markdown image. */
  imageAlt?: string;
  /** Caption under the image, from a markdown image's title. */
  imageCaption?: string;
  /** "contain" shows the whole image; unset crops it to fill the box. */
  imageFit?: "contain";
  imageUrl?: string;
  kind?:
    | "section"
    | "separator"
    | "component"
    | "image"
    | "youtube"
    | "twitter"
    | "shape"
    | "text"
    | "page-number"
    | "timer"
    | "qr-code"
    | "url-qr";
  sectionId?: string;
  shapeColor?: string;
  shapeType?: ShapeType;
  staticText?: string;
  /**
   * Click beat this box waits for. Unset means it is on screen from the start.
   * 1 appears on the first click, 2 on the second, and so on.
   */
  step?: number;
  /** Hex color for text boxes; unset means the theme's text color. */
  textColor?: string;
  textStyle?: "title" | "subtitle" | "body";
  twitterUrl?: string;
  w: number;
  x: number;
  y: number;
  youtubeUrl?: string;
}

export interface SlideLayout {
  canvasLayout: CanvasBox[];
  id: string;
  /** This slide's animated background; unset follows the deck. */
  shader?: SlideShaderId;
  /** Playground settings for this slide's own shader. */
  shaderSettings?: ShaderSettings;
  speakerNotes?: string;
  /** How this slide enters when presenting; unset follows the deck. */
  transition?: SlideTransitionId;
  /** Typography this slide sets for itself; anything unset follows the deck. */
  typography?: TypographyOverride;
}

/** A slide as written to the `canvas_layout` column, with every field checked. */
function toStoredSlide(slide: SlideLayout): SlideLayout {
  const typography = normalizeTypographyOverride(slide.typography);
  const transition = normalizeSlideTransitionOverride(slide.transition);
  const shader = normalizeSlideShaderOverride(slide.shader);
  // Settings only mean something with the slide's own shader.
  const shaderSettings = shader
    ? normalizeShaderSettingsOverride(slide.shaderSettings)
    : undefined;
  return {
    id: slide.id,
    canvasLayout: normalizeCanvasLayout(slide.canvasLayout),
    speakerNotes: slide.speakerNotes ?? "",
    ...(typography ? { typography } : {}),
    ...(transition ? { transition } : {}),
    ...(shader ? { shader } : {}),
    ...(shaderSettings ? { shaderSettings } : {}),
  };
}

export interface DeckWidget {
  compiledJs: string;
  componentName: string;
  deckId: string;
  id: string;
  sourceTsx: string;
  updatedAt: string;
}

const DECORATIVE_KINDS = new Set<CanvasBox["kind"]>([
  "image",
  "youtube",
  "twitter",
  "shape",
  "text",
  "page-number",
  "timer",
  "qr-code",
  "url-qr",
]);

const TEXT_STYLES = new Set<CanvasBox["textStyle"]>([
  undefined,
  "title",
  "subtitle",
  "body",
]);

type ValidCanvasBoxCandidate = Partial<CanvasBox> &
  Pick<CanvasBox, "id" | "x" | "y" | "w" | "h">;

function isValidCanvasBoxCandidate(
  candidate: Partial<CanvasBox>
): candidate is ValidCanvasBoxCandidate {
  const { kind } = candidate;
  const isSectionLike =
    !DECORATIVE_KINDS.has(kind) && kind !== "separator" && kind !== "component";
  const isComponentLike = kind === "component";
  return (
    typeof candidate.id === "string" &&
    !(isSectionLike && typeof candidate.sectionId !== "string") &&
    !(isComponentLike && typeof candidate.componentName !== "string") &&
    Number.isFinite(candidate.x) &&
    Number.isFinite(candidate.y) &&
    Number.isFinite(candidate.w) &&
    Number.isFinite(candidate.h) &&
    TEXT_STYLES.has(candidate.textStyle)
  );
}

const MAX_IMAGE_TEXT_LENGTH = 500;
/** A box can wait a handful of clicks, not an unbounded count. */
const MAX_CLICK_STEP = 20;

function readClickStep(value: unknown): number | undefined {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > MAX_CLICK_STEP
  ) {
    return undefined;
  }
  return value;
}

function toOptionalText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, MAX_IMAGE_TEXT_LENGTH)
    : undefined;
}

function normalizeCanvasBox(item: unknown): CanvasBox | null {
  if (typeof item !== "object" || item === null) {
    return null;
  }
  const candidate = item as Partial<CanvasBox>;
  if (!isValidCanvasBoxCandidate(candidate)) {
    return null;
  }
  const step = readClickStep(candidate.step);
  return {
    id: candidate.id,
    kind: candidate.kind ?? "section",
    sectionId: candidate.sectionId,
    componentName: candidate.componentName,
    imageUrl: toSafeHttpUrl(candidate.imageUrl),
    imageAlt: toOptionalText(candidate.imageAlt),
    imageCaption: toOptionalText(candidate.imageCaption),
    imageFit: candidate.imageFit === "contain" ? "contain" : undefined,
    cornerRadius: isCornerRadius(candidate.cornerRadius)
      ? candidate.cornerRadius
      : undefined,
    textColor: isHexColor(candidate.textColor)
      ? candidate.textColor
      : undefined,
    youtubeUrl: toSafeHttpUrl(candidate.youtubeUrl),
    twitterUrl: toSafeHttpUrl(candidate.twitterUrl),
    // Hex only: this value is written into an inline style during SSR, where
    // React does not stop a value like "red;position:fixed" adding properties.
    shapeColor: isHexColor(candidate.shapeColor)
      ? candidate.shapeColor
      : undefined,
    shapeType:
      candidate.shapeType && SHAPE_TYPES.includes(candidate.shapeType)
        ? candidate.shapeType
        : undefined,
    staticText:
      typeof candidate.staticText === "string"
        ? candidate.staticText
        : undefined,
    ...(step !== undefined ? { step } : {}),
    customQrUrl: toSafeHttpUrl(candidate.customQrUrl),
    x: Math.max(0, Math.min(100, candidate.x)),
    y: Math.max(0, Math.min(100, candidate.y)),
    w: Math.max(10, Math.min(100, candidate.w)),
    h: Math.max(10, Math.min(100, candidate.h)),
    textStyle: candidate.textStyle ?? "body",
  };
}

export function normalizeCanvasLayout(layout: unknown): CanvasBox[] {
  if (!Array.isArray(layout)) {
    return [];
  }
  return splitAttachedWidgets(
    layout.map(normalizeCanvasBox).filter((b): b is CanvasBox => b !== null)
  );
}

function normalizeSlideLayout(item: unknown): SlideLayout | null {
  if (typeof item !== "object" || item === null) {
    return null;
  }
  const candidate = item as Record<string, unknown>;
  if (typeof candidate.id !== "string") {
    return null;
  }
  return {
    id: candidate.id,
    canvasLayout: normalizeCanvasLayout(candidate.canvasLayout),
    speakerNotes:
      typeof candidate.speakerNotes === "string" ? candidate.speakerNotes : "",
    typography: normalizeTypographyOverride(candidate.typography),
    transition: normalizeSlideTransitionOverride(candidate.transition),
    shader: normalizeSlideShaderOverride(candidate.shader),
    shaderSettings: normalizeShaderSettingsOverride(candidate.shaderSettings),
  };
}

/**
 * Parses the raw JSON stored in `canvas_layout` column into `SlideLayout[]`.
 * Handles two formats:
 *   - New:  SlideLayout[]  → [{ id, canvasLayout: CanvasBox[] }, ...]
 *   - Old:  CanvasBox[]    → migrated to [{ id: 'slide-1', canvasLayout: boxes }]
 */
function parseSlides(raw: unknown): SlideLayout[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [];
  }

  const first = raw[0];
  // New format: first element has a `canvasLayout` array property
  if (
    typeof first === "object" &&
    first !== null &&
    "canvasLayout" in first &&
    Array.isArray((first as Record<string, unknown>).canvasLayout)
  ) {
    return raw
      .map(normalizeSlideLayout)
      .filter((s): s is SlideLayout => s !== null);
  }

  // Old format: CanvasBox[] — migrate to single slide for backward compat
  const boxes = normalizeCanvasLayout(raw);
  if (boxes.length === 0) {
    return [];
  }
  return [{ id: "slide-1", canvasLayout: boxes, speakerNotes: "" }];
}

export interface Deck {
  createdAt: string;
  id: string;
  mdx: string;
  /** Animated background behind every slide that doesn't pick its own. */
  shader: SlideShaderId;
  /** The deck shader's playground settings. */
  shaderSettings: ShaderSettings;
  /** Each entry is one presentation slide with its own canvas layout. */
  slides: SlideLayout[];
  title: string;
  /** How the deck moves between slides when presenting. */
  transition: SlideTransitionId;
  /** Font for each markdown role (title, subtitle, body) across the deck. */
  typography: DeckTypography;
  updatedAt: string;
  userId: string;
  widgets: DeckWidget[];
}

type DeckRow = typeof deckTable.$inferSelect;
type DeckWidgetRow = typeof deckWidgetTable.$inferSelect;

function rowToDeck(row: DeckRow, widgets: DeckWidget[]): Deck {
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    mdx: row.mdx,
    widgets,
    slides: parseSlides(row.canvasLayout),
    typography: normalizeDeckTypography(row.typography),
    transition: normalizeSlideTransition(row.transition),
    shader: normalizeSlideShader(row.shader),
    shaderSettings: normalizeShaderSettings(row.shaderSettings),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function rowToDeckWidget(row: DeckWidgetRow): DeckWidget {
  return {
    compiledJs: row.compiledJs,
    componentName: row.componentName,
    deckId: row.deckId,
    id: row.id,
    sourceTsx: row.sourceTsx,
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function listWidgetsForDeckIds(
  deckIds: string[]
): Promise<Map<string, DeckWidget[]>> {
  const byDeck = new Map<string, DeckWidget[]>();
  if (deckIds.length === 0) {
    return byDeck;
  }
  const rows = await db
    .select()
    .from(deckWidgetTable)
    .where(inArray(deckWidgetTable.deckId, deckIds));
  for (const row of rows) {
    const key = row.deckId;
    const current = byDeck.get(key) ?? [];
    current.push(rowToDeckWidget(row));
    byDeck.set(key, current);
  }
  return byDeck;
}

export async function getDeck(deckId: string): Promise<Deck | null> {
  const rows = await db
    .select()
    .from(deckTable)
    .where(eq(deckTable.id, deckId))
    .limit(1);
  const row = rows[0];
  if (!row) {
    return null;
  }
  const widgets = await listWidgetsForDeckIds([row.id]);
  return rowToDeck(row, widgets.get(row.id) ?? []);
}

export async function getDeckForUser(
  deckId: string,
  userId: string
): Promise<Deck | null> {
  const rows = await db
    .select()
    .from(deckTable)
    .where(and(eq(deckTable.id, deckId), eq(deckTable.userId, userId)))
    .limit(1);
  const row = rows[0];
  if (!row) {
    return null;
  }
  const widgets = await listWidgetsForDeckIds([row.id]);
  return rowToDeck(row, widgets.get(row.id) ?? []);
}

export async function listUserDecks(userId: string): Promise<Deck[]> {
  const rows = await db
    .select()
    .from(deckTable)
    .where(eq(deckTable.userId, userId));
  const widgetsByDeckId = await listWidgetsForDeckIds(
    rows.map((row) => row.id)
  );
  return rows.map((row) => rowToDeck(row, widgetsByDeckId.get(row.id) ?? []));
}

async function countUserDecks(userId: string): Promise<number> {
  return await db.$count(deckTable, eq(deckTable.userId, userId));
}

/**
 * Creates a deck, holding each account to MAX_DECKS_PER_USER. The count is
 * checked before the insert (the usual rejection) and again after it: two
 * creates racing at the limit can both pass the first check, so whichever
 * finds the account over the limit afterwards removes its own deck. The
 * account can never stay above the limit.
 */
export async function saveDeck(
  data: Omit<
    Deck,
    | "id"
    | "createdAt"
    | "updatedAt"
    | "widgets"
    | "typography"
    | "transition"
    | "shader"
    | "shaderSettings"
  > & {
    id?: string;
    shader?: SlideShaderId;
    shaderSettings?: ShaderSettings;
    typography?: DeckTypography;
    transition?: SlideTransitionId;
  }
): Promise<Deck> {
  if ((await countUserDecks(data.userId)) >= MAX_DECKS_PER_USER) {
    throw new UserFacingError(DECK_LIMIT_MESSAGE);
  }

  const now = new Date();
  const id = data.id ?? nanoid();
  const slides = data.slides.map(toStoredSlide);
  const [row] = await db
    .insert(deckTable)
    .values({
      id,
      userId: data.userId,
      title: data.title,
      mdx: data.mdx,
      canvasLayout: slides,
      typography: normalizeDeckTypography(data.typography),
      transition: normalizeSlideTransition(data.transition),
      shader: normalizeSlideShader(data.shader),
      shaderSettings: normalizeShaderSettings(data.shaderSettings),
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  if ((await countUserDecks(data.userId)) > MAX_DECKS_PER_USER) {
    await deleteDeck(row.id, data.userId);
    throw new UserFacingError(DECK_LIMIT_MESSAGE);
  }
  return rowToDeck(row, []);
}

export async function updateDeck(
  deckId: string,
  userId: string,
  updates: Partial<
    Pick<
      Deck,
      | "title"
      | "mdx"
      | "slides"
      | "typography"
      | "transition"
      | "shader"
      | "shaderSettings"
    >
  >
): Promise<Deck | null> {
  const set: Partial<DeckRow> & { updatedAt: Date } = {
    updatedAt: new Date(),
  };
  if (updates.title !== undefined) {
    set.title = updates.title;
  }
  if (updates.mdx !== undefined) {
    set.mdx = updates.mdx;
  }
  if (updates.slides !== undefined) {
    set.canvasLayout = updates.slides.map(toStoredSlide);
  }
  if (updates.typography !== undefined) {
    set.typography = normalizeDeckTypography(updates.typography);
  }
  if (updates.transition !== undefined) {
    set.transition = normalizeSlideTransition(updates.transition);
  }
  if (updates.shader !== undefined) {
    set.shader = normalizeSlideShader(updates.shader);
  }
  if (updates.shaderSettings !== undefined) {
    set.shaderSettings = normalizeShaderSettings(updates.shaderSettings);
  }

  const rows = await db
    .update(deckTable)
    .set(set)
    .where(and(eq(deckTable.id, deckId), eq(deckTable.userId, userId)))
    .returning();
  const row = rows[0];
  if (!row) {
    return null;
  }
  const widgets = await listWidgetsForDeckIds([row.id]);
  return rowToDeck(row, widgets.get(row.id) ?? []);
}

export async function deleteDeck(
  deckId: string,
  userId: string
): Promise<void> {
  await db
    .delete(deckTable)
    .where(and(eq(deckTable.id, deckId), eq(deckTable.userId, userId)));
}

export async function upsertDeckWidget(input: {
  componentName: string;
  compiledJs: string;
  deckId: string;
  sourceTsx: string;
  userId: string;
}): Promise<DeckWidget> {
  const now = new Date();
  const existing = await db
    .select()
    .from(deckWidgetTable)
    .where(
      and(
        eq(deckWidgetTable.deckId, input.deckId),
        eq(deckWidgetTable.componentName, input.componentName),
        eq(deckWidgetTable.userId, input.userId)
      )
    )
    .limit(1);
  const row = existing[0];
  if (row) {
    const updatedRows = await db
      .update(deckWidgetTable)
      .set({
        compiledJs: input.compiledJs,
        sourceTsx: input.sourceTsx,
        updatedAt: now,
      })
      .where(eq(deckWidgetTable.id, row.id))
      .returning();
    return rowToDeckWidget(updatedRows[0]);
  }
  const inserted = await db
    .insert(deckWidgetTable)
    .values({
      id: nanoid(),
      deckId: input.deckId,
      userId: input.userId,
      componentName: input.componentName,
      sourceTsx: input.sourceTsx,
      compiledJs: input.compiledJs,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return rowToDeckWidget(inserted[0]);
}
