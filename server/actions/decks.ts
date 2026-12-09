"use server";

import { headers } from "next/headers";

import {
  type ActionResult,
  toActionResult,
  UserFacingError,
} from "@/lib/action-result";
import { auth } from "@/lib/auth";
import {
  DECK_CREATE_RATE_LIMIT,
  getDeckTitleError,
  MAX_BOXES_PER_SLIDE,
  MAX_SLIDES_PER_DECK,
  STATIC_TEXT_MAX_LENGTH,
} from "@/lib/deck-limits";
import {
  normalizeShaderSettings,
  normalizeSlideShader,
  type ShaderSettings,
  type SlideShaderId,
} from "@/lib/deck-shaders";
import {
  normalizeSlideTransition,
  type SlideTransitionId,
} from "@/lib/deck-transitions";
import {
  type DeckTypography,
  normalizeDeckTypography,
} from "@/lib/deck-typeset";
import {
  type Deck,
  type DeckWidget,
  deleteDeck,
  getDeck,
  listUserDecks,
  type SlideLayout,
  saveDeck,
  updateDeck,
  upsertDeckWidget,
} from "@/lib/decks";
import { DEFAULT_DECK_TITLE, EMPTY_DECK_MDX } from "@/lib/default-deck";
import { isRateLimited } from "@/lib/rate-limit";
import {
  compileWidgetTsx,
  extractDefaultWidgetComponentName,
  toPascalCase,
} from "@/lib/widget-compiler";

const TSX_EXT_RE = /\.tsx?$/i;
const NOTES_MAX_LENGTH = 1500;
const MDX_MAX_LENGTH = 500_000;

/**
 * Checks a deck name from the client and returns it as stored (trimmed).
 * Server action arguments come straight from the network, so the type is
 * checked too.
 */
function normalizeDeckTitle(title: unknown): string | undefined {
  if (title === undefined) {
    return undefined;
  }
  if (typeof title !== "string") {
    throw new UserFacingError("Deck name must be text.");
  }
  const error = getDeckTitleError(title);
  if (error) {
    throw new UserFacingError(error);
  }
  return title.trim();
}

function validateDeckInput(data: { mdx?: unknown; slides?: SlideLayout[] }) {
  if (
    data.mdx !== undefined &&
    (typeof data.mdx !== "string" || data.mdx.length > MDX_MAX_LENGTH)
  ) {
    throw new UserFacingError("Deck content is too large.");
  }
  if (data.slides) {
    validateSlides(data.slides);
  }
}

function validateSlides(slides: SlideLayout[]) {
  if (!Array.isArray(slides) || slides.length > MAX_SLIDES_PER_DECK) {
    throw new UserFacingError(
      `A deck can have at most ${MAX_SLIDES_PER_DECK} slides.`
    );
  }
  for (const slide of slides) {
    if (
      slide.speakerNotes !== undefined &&
      slide.speakerNotes.length > NOTES_MAX_LENGTH
    ) {
      throw new UserFacingError(
        `Speaker notes must be ${NOTES_MAX_LENGTH} characters or fewer.`
      );
    }
    const boxes = Array.isArray(slide.canvasLayout) ? slide.canvasLayout : [];
    if (boxes.length > MAX_BOXES_PER_SLIDE) {
      throw new UserFacingError(
        `A slide can have at most ${MAX_BOXES_PER_SLIDE} elements.`
      );
    }
    for (const box of boxes) {
      if (
        typeof box.staticText === "string" &&
        box.staticText.length > STATIC_TEXT_MAX_LENGTH
      ) {
        throw new UserFacingError(
          `Text boxes must be ${STATIC_TEXT_MAX_LENGTH} characters or fewer.`
        );
      }
    }
  }
}

async function requireSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    throw new Error("Unauthorized");
  }
  return session;
}

export async function listDecksAction(): Promise<Deck[]> {
  const session = await requireSession();
  return listUserDecks(session.user.id);
}

/**
 * Creates a deck for the signed-in user. Rate limited per account, and the
 * deck cap is enforced in saveDeck. Problems the user can fix come back as
 * `{ ok: false, error }`; see lib/action-result.ts.
 */
export async function createDeckAction(data?: {
  title?: string;
  mdx?: string;
  slides?: SlideLayout[];
  typography?: DeckTypography;
  transition?: SlideTransitionId;
  shader?: SlideShaderId;
  shaderSettings?: ShaderSettings;
}): Promise<ActionResult<Deck>> {
  const session = await requireSession();
  return await toActionResult(async () => {
    const title = normalizeDeckTitle(data?.title);
    validateDeckInput({ mdx: data?.mdx, slides: data?.slides });
    const limited = await isRateLimited(
      `deck-create:${session.user.id}`,
      DECK_CREATE_RATE_LIMIT.max,
      DECK_CREATE_RATE_LIMIT.windowSeconds
    );
    if (limited) {
      throw new UserFacingError(
        "You're creating decks too quickly. Try again in a few minutes."
      );
    }
    return await saveDeck({
      userId: session.user.id,
      title: title ?? DEFAULT_DECK_TITLE,
      mdx: data?.mdx ?? EMPTY_DECK_MDX,
      slides: data?.slides ?? [],
      // Client input: anything unknown falls back to the default font per role.
      typography: normalizeDeckTypography(data?.typography),
      transition: normalizeSlideTransition(data?.transition),
      shader: normalizeSlideShader(data?.shader),
      shaderSettings: normalizeShaderSettings(data?.shaderSettings),
    });
  });
}

export async function updateDeckAction(
  deckId: string,
  updates: {
    title?: string;
    mdx?: string;
    slides?: SlideLayout[];
    typography?: DeckTypography;
    transition?: SlideTransitionId;
    shader?: SlideShaderId;
    shaderSettings?: ShaderSettings;
  }
): Promise<ActionResult<Deck>> {
  const session = await requireSession();
  const existing = await getDeck(deckId);
  if (!existing || existing.userId !== session.user.id) {
    throw new Error("Not found");
  }
  return await toActionResult(async () => {
    const title = normalizeDeckTitle(updates.title);
    validateDeckInput({ mdx: updates.mdx, slides: updates.slides });
    const updated = await updateDeck(deckId, session.user.id, {
      title,
      mdx: updates.mdx,
      slides: updates.slides,
      typography:
        updates.typography === undefined
          ? undefined
          : normalizeDeckTypography(updates.typography),
      transition:
        updates.transition === undefined
          ? undefined
          : normalizeSlideTransition(updates.transition),
      shader:
        updates.shader === undefined
          ? undefined
          : normalizeSlideShader(updates.shader),
      shaderSettings:
        updates.shaderSettings === undefined
          ? undefined
          : normalizeShaderSettings(updates.shaderSettings),
    });
    if (!updated) {
      throw new Error("Update failed");
    }
    return updated;
  });
}

export async function deleteDeckAction(deckId: string): Promise<void> {
  const session = await requireSession();
  const existing = await getDeck(deckId);
  if (!existing || existing.userId !== session.user.id) {
    throw new Error("Not found");
  }
  await deleteDeck(deckId, session.user.id);
}

export async function uploadDeckWidgetAction(input: {
  deckId: string;
  fileName: string;
  sourceTsx: string;
}): Promise<DeckWidget> {
  const session = await requireSession();
  const existing = await getDeck(input.deckId);
  if (!existing || existing.userId !== session.user.id) {
    throw new Error("Not found");
  }
  const sourceComponentName = extractDefaultWidgetComponentName(
    input.sourceTsx
  );
  const fileComponentName = toPascalCase(
    input.fileName.replace(TSX_EXT_RE, "").trim()
  );
  const componentName = sourceComponentName || fileComponentName;
  if (!componentName) {
    throw new Error("Invalid widget file name");
  }
  const compiledJs = compileWidgetTsx(input.sourceTsx);
  return upsertDeckWidget({
    componentName,
    compiledJs,
    deckId: input.deckId,
    sourceTsx: input.sourceTsx,
    userId: session.user.id,
  });
}
