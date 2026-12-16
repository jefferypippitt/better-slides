import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { getDeckClickStepCounts } from "@/lib/click-steps";
import { isValidDeckShare } from "@/lib/deck-share";
import { getDeck, getDeckForUser } from "@/lib/decks";
import { verifyPresenterToken } from "@/lib/presenter-token";
import { getSpeakerNotesForDeck } from "@/lib/speaker-notes";

export interface NotesPageData {
  notes: (string | null)[];
  stepsPerSlide: number[];
  syncEndpoint: string;
}

/** How someone without the owner's session may open a deck's notes. */
export interface NotesAccess {
  /** The deck's team link id, valid until the owner resets or stops it. */
  share?: string;
  /** A signed follow-along token from the QR code or Copy link (2 hours). */
  token?: string;
}

/** The query string that carries the access on to the sync endpoints. */
async function linkAccessQuery(
  deckId: string,
  access: NotesAccess
): Promise<string | null> {
  if (access.token && verifyPresenterToken(access.token, deckId, "notes")) {
    return `pt=${encodeURIComponent(access.token)}`;
  }
  if (access.share && (await isValidDeckShare(deckId, access.share))) {
    return `share=${encodeURIComponent(access.share)}`;
  }
  return null;
}

export async function getNotesPageData(
  deckId: string,
  access: NotesAccess = {}
): Promise<NotesPageData | null> {
  const accessQuery = await linkAccessQuery(deckId, access);
  if (accessQuery) {
    const deck = await getDeck(deckId);
    if (!deck) {
      return null;
    }
    const syncEndpoint = `/api/notes-sync?deckId=${encodeURIComponent(deckId)}&${accessQuery}`;
    return {
      notes: getSpeakerNotesForDeck(deck),
      stepsPerSlide: getDeckClickStepCounts(deck),
      syncEndpoint,
    };
  }

  let session: Awaited<ReturnType<typeof auth.api.getSession>> = null;
  try {
    session = await auth.api.getSession({ headers: await headers() });
  } catch {
    return null;
  }
  if (!session) {
    return null;
  }

  const deck = await getDeckForUser(deckId, session.user.id);
  if (!deck) {
    return null;
  }

  return {
    notes: getSpeakerNotesForDeck(deck),
    stepsPerSlide: getDeckClickStepCounts(deck),
    syncEndpoint: `/api/notes-sync?deckId=${encodeURIComponent(deckId)}`,
  };
}
