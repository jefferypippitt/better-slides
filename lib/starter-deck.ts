import type { EditorState, TransactionSpec } from "@codemirror/state";

/** YYYY-MM-DD in local time (toISOString would use UTC). */
export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * What Tab fills an empty deck with: front matter with today's date, then the
 * first slide's heading and description.
 */
export function buildStarterDeck(today: Date): string {
  return `---
title: My Deck
description: What it covers.
date: ${toIsoDate(today)}
---

# My Deck

A short description.`;
}

/**
 * Writes the starter into an empty deck, like accepting an autocomplete, with
 * the cursor at its end. Null once the deck has any text, so Tab indents.
 */
export function fillStarterDeck(
  state: EditorState,
  starter: string
): TransactionSpec | null {
  if (state.doc.length > 0) {
    return null;
  }
  return {
    changes: { from: 0, insert: starter },
    scrollIntoView: true,
    selection: { anchor: starter.length },
    userEvent: "input.complete",
  };
}
