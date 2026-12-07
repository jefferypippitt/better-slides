/**
 * What a server action returns when the user can fix the problem: a deck
 * name that's too long, the deck limit, the rate limit. Next.js replaces the
 * message of an error thrown from a server action with a generic one in
 * production, so these come back as values instead. Anything unexpected
 * (no session, someone else's deck) still throws, and stays opaque.
 */
export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/** An error whose message is safe and useful to show the user. */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserFacingError";
  }
}

/** Runs a server action body, turning UserFacingError into `{ ok: false }`. */
export async function toActionResult<T>(
  run: () => Promise<T>
): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (error) {
    if (error instanceof UserFacingError) {
      return { ok: false, error: error.message };
    }
    throw error;
  }
}

/** Client side: the action's data, or an Error carrying its message. */
export function unwrapActionResult<T>(result: ActionResult<T>): T {
  if (!result.ok) {
    throw new Error(result.error);
  }
  return result.data;
}
