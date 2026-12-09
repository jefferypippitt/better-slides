"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import {
  deleteDeckShare,
  getDeckShareId,
  notesSharePath,
  resetDeckShareId,
} from "@/lib/deck-share";
import { getDeckForUser } from "@/lib/decks";
import { createPresenterToken } from "@/lib/presenter-token";

/** Only the deck's owner may hand out links to its notes. */
async function requireOwnedDeck(deckId: string): Promise<void> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    throw new Error("Unauthorized");
  }
  const deck = await getDeckForUser(deckId, session.user.id);
  if (!deck) {
    throw new Error("Not found");
  }
}

/**
 * A follow-along link for one talk: the same signed token as the QR code,
 * so it works for anyone who has it, for 2 hours.
 */
export async function createFollowLinkAction(deckId: string): Promise<string> {
  await requireOwnedDeck(deckId);
  const token = createPresenterToken(deckId, "notes");
  return `/notes/${encodeURIComponent(deckId)}?pt=${encodeURIComponent(token)}`;
}

/** The deck's team link, or null when it isn't shared. */
export async function getTeamLinkAction(
  deckId: string
): Promise<string | null> {
  await requireOwnedDeck(deckId);
  const shareId = await getDeckShareId(deckId);
  return shareId ? notesSharePath(deckId, shareId) : null;
}

/** Creates the team link, or replaces it so earlier links stop working. */
export async function resetTeamLinkAction(deckId: string): Promise<string> {
  await requireOwnedDeck(deckId);
  const shareId = await resetDeckShareId(deckId);
  return notesSharePath(deckId, shareId);
}

/** Stops sharing: every team link for the deck stops working. */
export async function stopTeamLinkAction(deckId: string): Promise<void> {
  await requireOwnedDeck(deckId);
  await deleteDeckShare(deckId);
}
