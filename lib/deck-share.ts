import { randomBytes, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { deckShare } from "@/lib/db/schema";

/** 24 random bytes: 32 URL-safe characters, far too many to guess. */
const SHARE_ID_BYTES = 24;

export function createShareId(): string {
  return randomBytes(SHARE_ID_BYTES).toString("base64url");
}

/** The notes page a share id opens. */
export function notesSharePath(deckId: string, shareId: string): string {
  return `/notes/${encodeURIComponent(deckId)}?share=${encodeURIComponent(shareId)}`;
}

/** The deck's current team link id, or null when it isn't shared. */
export async function getDeckShareId(deckId: string): Promise<string | null> {
  const rows = await db
    .select({ shareId: deckShare.shareId })
    .from(deckShare)
    .where(eq(deckShare.deckId, deckId))
    .limit(1);
  return rows[0]?.shareId ?? null;
}

/**
 * Gives the deck a new team link, replacing any old one, so links handed
 * out before stop working.
 */
export async function resetDeckShareId(deckId: string): Promise<string> {
  const shareId = createShareId();
  await db
    .insert(deckShare)
    .values({ deckId, shareId, createdAt: new Date() })
    .onConflictDoUpdate({
      target: deckShare.deckId,
      set: { shareId, createdAt: new Date() },
    });
  return shareId;
}

/** Stops sharing: every team link for the deck stops working. */
export async function deleteDeckShare(deckId: string): Promise<void> {
  await db.delete(deckShare).where(eq(deckShare.deckId, deckId));
}

/** Whether shareId is the deck's current team link. */
export async function isValidDeckShare(
  deckId: string,
  shareId: string
): Promise<boolean> {
  if (!shareId) {
    return false;
  }
  const current = await getDeckShareId(deckId);
  if (!current) {
    return false;
  }
  const provided = Buffer.from(shareId);
  const expected = Buffer.from(current);
  return (
    provided.length === expected.length && timingSafeEqual(provided, expected)
  );
}
