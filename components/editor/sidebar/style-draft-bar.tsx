"use client";

import { Button } from "@/components/ui/button";

/** Unsaved fonts and transition, shared by the Fonts and Transitions panels. */
export interface StyleDraftControls {
  /** Whether there is anything to save. */
  dirty: boolean;
  onSave: () => void;
  saving: boolean;
}

/** Saves the fonts and transition being tried; disabled with nothing to save. */
export function SaveStyleButton({ draft }: { draft: StyleDraftControls }) {
  const { dirty, onSave, saving } = draft;
  return (
    <Button disabled={!dirty || saving} onClick={onSave} size="sm">
      {saving ? "Saving…" : "Save"}
    </Button>
  );
}
