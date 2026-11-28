/** Shared by the sign-up form and the server-side Better Auth hook. */

export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 50;

// Spam signups stuff ad links into the name field so they show up in
// "Welcome, {name}" emails. Reject anything that looks like a URL or domain.
const URL_LIKE_PATTERN =
  /https?:|www\.|:\/\/|\b[a-z0-9-]+\.(?:com|net|org|ru|ly|io|co|me|xyz|top|link|site|online|app|gg|tk|cc|info|biz)\b/i;
// Control and format characters (zero-width, bidi overrides, etc.).
const INVISIBLE_CHARS_PATTERN = /[\p{Cc}\p{Cf}]/u;
// Emoji are almost never part of a real name and are a strong spam signal here.
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

/** Returns an error message if the name is invalid, otherwise undefined. */
export function getNameError(name: unknown): string | undefined {
  if (typeof name !== "string") {
    return "Name is required.";
  }
  const trimmed = name.trim();
  if (trimmed.length < NAME_MIN_LENGTH) {
    return `Name must be at least ${NAME_MIN_LENGTH} characters.`;
  }
  if (trimmed.length > NAME_MAX_LENGTH) {
    return `Name must be ${NAME_MAX_LENGTH} characters or fewer.`;
  }
  if (
    URL_LIKE_PATTERN.test(trimmed) ||
    INVISIBLE_CHARS_PATTERN.test(trimmed) ||
    EMOJI_PATTERN.test(trimmed)
  ) {
    return "Name can't contain links, emoji, or hidden characters.";
  }
  return;
}
