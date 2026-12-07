export const MAX_SLIDES_PER_DECK = 200;
export const MAX_BOXES_PER_SLIDE = 100;
export const STATIC_TEXT_MAX_LENGTH = 1000;

/** Longest deck name, checked by the rename field and by the server. */
export const DECK_TITLE_MAX_LENGTH = 80;

/** Most decks one account can hold. The server enforces it on every create. */
export const MAX_DECKS_PER_USER = 50;

/**
 * Deck creation per account: at most this many creates in this window. It
 * stops scripted create/delete churn; normal use never comes close.
 */
export const DECK_CREATE_RATE_LIMIT = {
  max: 10,
  windowSeconds: 10 * 60,
} as const;

export const DECK_LIMIT_MESSAGE = `You've reached the ${MAX_DECKS_PER_USER}-deck limit. Delete a deck to create a new one.`;

/** Control characters (newlines, tabs, NUL…) have no place in a deck name. */
const CONTROL_CHAR_RE = /\p{Cc}/u;

/**
 * Why a deck name is invalid, or null when it is fine. Checks the name as it
 * will be stored: trimmed. Length counts characters, so an emoji is one.
 */
export function getDeckTitleError(title: string): string | null {
  const trimmed = title.trim();
  if (trimmed.length === 0) {
    return "Deck name can't be empty.";
  }
  if ([...trimmed].length > DECK_TITLE_MAX_LENGTH) {
    return `Deck name must be ${DECK_TITLE_MAX_LENGTH} characters or fewer.`;
  }
  if (CONTROL_CHAR_RE.test(trimmed)) {
    return "Deck name can't contain line breaks or control characters.";
  }
  return null;
}
