"use client";

import type { ComponentType } from "react";
import { VIEW_TOGGLE_CLASSES } from "@/components/editor/deck-sidebar";
import { MarkdownPreview } from "@/components/editor/markdown-preview";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { DeckTypography } from "@/lib/deck-typeset";
import type { Deck } from "@/lib/decks";
import type { MarkdownSection } from "@/lib/sections";

interface MdxEditorProps {
  onChange: (value: string) => void;
  value: string;
}

export type EditorSubView = "text" | "preview";

interface WriteEditorPaneProps {
  /** Deck widgets, so the Preview tab can render uploaded components. */
  deckWidgets: Deck["widgets"];
  editorSubView: EditorSubView;
  MdxEditorComponent: ComponentType<MdxEditorProps>;
  mdx: string;
  mdxSections: MarkdownSection[];
  onMdxChange: (value: string) => void;
  /** The Preview tab's "Go to slide & upload" on a missing widget. */
  onResolveMissingWidget: (
    section: MarkdownSection,
    componentName: string
  ) => void;
  onSetEditorSubView: (next: EditorSubView) => void;
  /** Typography for the Preview tab: the saved one plus any hover preview. */
  previewTypography: DeckTypography;
}

export function WriteEditorPane({
  previewTypography,
  deckWidgets,
  editorSubView,
  mdx,
  mdxSections,
  MdxEditorComponent,
  onMdxChange,
  onResolveMissingWidget,
  onSetEditorSubView,
}: WriteEditorPaneProps) {
  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* 36px row like the sidebar's; Text / Preview match the 28px Write /
            Layout toggle and the theme button. */}
        <div className="flex h-9 shrink-0 items-center gap-2 border-b px-2">
          <ToggleGroup
            aria-label="Editor tab"
            // Same width as the sidebar's Write / Layout toggle.
            className="w-44"
            onValueChange={(next) => {
              if (next === "text" || next === "preview") {
                onSetEditorSubView(next);
              }
            }}
            size="sm"
            type="single"
            value={editorSubView}
            variant="outline"
          >
            <ToggleGroupItem className={VIEW_TOGGLE_CLASSES} value="text">
              Text
            </ToggleGroupItem>
            <ToggleGroupItem className={VIEW_TOGGLE_CLASSES} value="preview">
              Preview
            </ToggleGroupItem>
          </ToggleGroup>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">
          {editorSubView === "text" && (
            <MdxEditorComponent onChange={onMdxChange} value={mdx} />
          )}
          {editorSubView === "preview" && (
            <MarkdownPreview
              onResolveMissingWidget={onResolveMissingWidget}
              sections={mdxSections}
              typography={previewTypography}
              uploadedWidgets={deckWidgets.map((widget) => ({
                compiledJs: widget.compiledJs,
                componentName: widget.componentName,
              }))}
            />
          )}
        </div>
      </div>
    </div>
  );
}
