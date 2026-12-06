"use client";

import { TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { SidePanel } from "@/components/editor/sidebar/panel-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Deck } from "@/lib/decks";

export const DECK_SETTINGS_PANEL_ID = "deck-settings-panel";

const DECK_NAME_INPUT_ID = "deck-settings-name";
const DECK_TITLE_MAX_LENGTH = 80;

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
      <div className="flex flex-col gap-1 rounded-md border px-2 py-1.5">
        <Label
          className="font-normal text-[10px] text-muted-foreground"
          htmlFor={DECK_NAME_INPUT_ID}
        >
          Name
        </Label>
        <Input
          className="h-7 px-1.5 font-medium text-xs"
          id={DECK_NAME_INPUT_ID}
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
          value={name}
        />
      </div>
      <Button
        className="text-destructive hover:text-destructive"
        onClick={onDelete}
        size="sm"
        variant="outline"
      >
        Delete deck
        <TrashIcon data-icon="inline-end" />
      </Button>
    </SidePanel>
  );
}
