"use client";

import { useState } from "react";
import { SidePanel } from "@/components/editor/sidebar/panel-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DECK_TITLE_MAX_LENGTH } from "@/lib/deck-limits";
import type { Deck } from "@/lib/decks";

export const DECK_SETTINGS_PANEL_ID = "deck-settings-panel";

interface DeckSettingsPanelProps {
  deck: Deck;
  /** Opens the delete confirmation for this deck. */
  onDelete: () => void;
  onRename: (title: string) => void;
}

/**
 * One deck's settings, opened from the chevron on its row in the deck list:
 * rename it, or delete it. Mount it with `key={deck.id}` so the name field
 * starts fresh for each deck.
 */
export function DeckSettingsPanel({
  deck,
  onDelete,
  onRename,
}: DeckSettingsPanelProps) {
  const [name, setName] = useState(deck.title);

  function commitRename() {
    const next = name.trim();
    if (next.length === 0) {
      setName(deck.title);
      return;
    }
    if (next !== deck.title) {
      onRename(next);
    }
  }

  return (
    <SidePanel id={DECK_SETTINGS_PANEL_ID} label={`${deck.title} settings`}>
      <Input
        aria-label="Rename deck"
        className="h-7 px-1.5 font-medium text-xs"
        maxLength={DECK_TITLE_MAX_LENGTH}
        onBlur={commitRename}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            commitRename();
          }
          if (event.key === "Escape") {
            setName(deck.title);
          }
        }}
        placeholder="Deck name"
        value={name}
      />
      <Button onClick={onDelete} size="sm" variant="destructive">
        Delete Deck
      </Button>
    </SidePanel>
  );
}
