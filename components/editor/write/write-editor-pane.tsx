"use client";

import type { ComponentType } from "react";
import { DeckSidebar } from "@/components/editor/deck-sidebar";
import { MarkdownPreview } from "@/components/editor/markdown-preview";
import type { TransitionsPanelControls } from "@/components/editor/sidebar/transitions-panel";
import type { TypesetPanelControls } from "@/components/editor/sidebar/typeset-panel";
import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarTrigger,
} from "@/components/ui/menubar";
import type { DeckTypography } from "@/lib/deck-typeset";
import type { Deck } from "@/lib/decks";
import type { MarkdownSection } from "@/lib/sections";

interface MdxEditorProps {
  onChange: (value: string) => void;
  value: string;
}

export type EditorSubView = "text" | "preview";

interface WriteEditorPaneProps {
  activeDeckId: string | null;
  decks: Deck[];
  /** Deck widgets, so the Preview tab can render uploaded components. */
  deckWidgets: Deck["widgets"];
  editorSubView: EditorSubView;
  MdxEditorComponent: ComponentType<MdxEditorProps>;
  mdx: string;
  mdxSections: MarkdownSection[];
  onClear: () => void;
  onDeleteAllDecks: () => void | Promise<void>;
  onDeleteDeck: (id: string) => void | Promise<void>;
  onMdxChange: (value: string) => void;
  onRenameDeck: (id: string, newTitle: string) => void;
  onSelectDeck: (id: string) => void;
  onSetEditorSubView: (next: EditorSubView) => void;
  onUploadMarkdown: () => void;
  onUploadWidgetToLibrary: () => void;
  /** Typography for the Preview tab: the saved one plus any hover preview. */
  previewTypography: DeckTypography;
  transitionControls: TransitionsPanelControls;
  typesetControls: TypesetPanelControls;
  uploadError: string;
  uploading: boolean;
  widgetUploading: boolean;
}

export function WriteEditorPane({
  typesetControls,
  transitionControls,
  previewTypography,
  activeDeckId,
  decks,
  deckWidgets,
  editorSubView,
  mdx,
  mdxSections,
  MdxEditorComponent,
  onClear,
  onDeleteAllDecks,
  onDeleteDeck,
  onMdxChange,
  onRenameDeck,
  onSelectDeck,
  onSetEditorSubView,
  onUploadMarkdown,
  onUploadWidgetToLibrary,
  uploadError,
  uploading,
  widgetUploading,
}: WriteEditorPaneProps) {
  return (
    <div className="flex min-h-0 flex-1">
      <DeckSidebar
        activeDeckId={activeDeckId}
        decks={decks}
        onDeleteAllDecks={onDeleteAllDecks}
        onDeleteDeck={onDeleteDeck}
        onRenameDeck={onRenameDeck}
        onSelectDeck={onSelectDeck}
        showElementActions={false}
        transitionControls={transitionControls}
        typesetControls={typesetControls}
      />
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center gap-2 border-b px-3 py-1">
          <Menubar>
            <MenubarMenu>
              <MenubarTrigger
                className={editorSubView === "text" ? "bg-muted" : ""}
                onClick={() => onSetEditorSubView("text")}
              >
                Text
              </MenubarTrigger>
              <MenubarContent>
                <MenubarItem onSelect={onClear}>Clear</MenubarItem>
                <MenubarSeparator />
                <MenubarItem disabled={uploading} onSelect={onUploadMarkdown}>
                  {uploading ? "Importing…" : "Upload Markdown"}
                </MenubarItem>
                <MenubarItem
                  disabled={widgetUploading}
                  onSelect={onUploadWidgetToLibrary}
                >
                  {widgetUploading
                    ? "Uploading widget…"
                    : "Upload Widget (.tsx)"}
                </MenubarItem>
              </MenubarContent>
            </MenubarMenu>
            <MenubarMenu>
              <MenubarTrigger
                className={editorSubView === "preview" ? "bg-muted" : ""}
                onClick={() => onSetEditorSubView("preview")}
              >
                Preview
              </MenubarTrigger>
            </MenubarMenu>
          </Menubar>
          {uploadError && (
            <span className="text-destructive text-xs">{uploadError}</span>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">
          {editorSubView === "text" && (
            <MdxEditorComponent onChange={onMdxChange} value={mdx} />
          )}
          {editorSubView === "preview" && (
            <MarkdownPreview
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
