"use server";

import { getNotesPageData, type NotesAccess } from "@/server/notes";

export type { NotesAccess, NotesPageData } from "@/server/notes";

export async function getNotesAction(deckId: string, access?: NotesAccess) {
  return await getNotesPageData(deckId, access);
}
