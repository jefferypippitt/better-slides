"use client";

import { useState } from "react";
import { PanelCard, SidePanel } from "@/components/editor/sidebar/panel-card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Spinner } from "@/components/ui/spinner";
import { DECK_LIMIT_MESSAGE } from "@/lib/deck-limits";
import { DECK_TEMPLATES, type DeckTemplate } from "@/lib/deck-templates";

export const TEMPLATES_PANEL_ID = "deck-templates-panel";

/**
 * Starter decks, opened from the Templates row. Each card asks before it
 * creates a deck, and the dialog stays busy until the deck exists, so
 * repeated clicks can't pile up copies. Long titles truncate, with the full
 * name on hover.
 */
export function TemplatesPanel({
  atDeckLimit,
  onUseTemplate,
}: {
  /** At the deck cap: the dialog explains instead of offering Create. */
  atDeckLimit: boolean;
  onUseTemplate: (templateId: string) => void | Promise<void>;
}) {
  const [pendingTemplate, setPendingTemplate] = useState<DeckTemplate | null>(
    null
  );
  const [creating, setCreating] = useState(false);

  async function createFromPendingTemplate() {
    if (!pendingTemplate || creating) {
      return;
    }
    setCreating(true);
    try {
      await onUseTemplate(pendingTemplate.id);
      setPendingTemplate(null);
    } finally {
      setCreating(false);
    }
  }

  return (
    <>
      <SidePanel id={TEMPLATES_PANEL_ID} label="Templates">
        {DECK_TEMPLATES.map((template) => (
          <PanelCard
            category={template.category}
            key={template.id}
            label={template.title}
            onClick={() => setPendingTemplate(template)}
            title={`New deck from ${template.title}`}
          />
        ))}
      </SidePanel>

      <AlertDialog
        onOpenChange={(open) => {
          if (!(open || creating)) {
            setPendingTemplate(null);
          }
        }}
        open={pendingTemplate !== null}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Create a new deck?</AlertDialogTitle>
            <AlertDialogDescription>
              {atDeckLimit ? (
                DECK_LIMIT_MESSAGE
              ) : (
                <>
                  This adds a new deck called &ldquo;{pendingTemplate?.title}
                  &rdquo; to your workspace, copied from the template.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={creating}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={creating || atDeckLimit}
              onClick={async (event) => {
                event.preventDefault();
                await createFromPendingTemplate();
              }}
            >
              {creating ? "Creating" : "Create Deck"}
              {creating && <Spinner data-icon="inline-end" />}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
