"use client";

import { Plus, Trash } from "@phosphor-icons/react";
import {
  DeckSidebar,
  type NotesRowControls,
} from "@/components/editor/deck-sidebar";
import { LayoutCanvas } from "@/components/editor/layout-canvas";
import type {
  TypesetPanelControls,
  TypographyScope,
} from "@/components/editor/sidebar/typeset-panel";
import type { WidgetsPanelControls } from "@/components/editor/sidebar/widgets-panel";
import { Button } from "@/components/ui/button";
import { Typescript } from "@/components/ui/svgs/typescript";
import {
  type DeckTypography,
  getSlideFont,
  getSlideFontFamily,
  TYPESET_FONT_ROLES,
  type TypographyOverride,
} from "@/lib/deck-typeset";
import type { Deck, SlideLayout } from "@/lib/decks";
import { getWidgetBoxNames } from "@/lib/widget-boxes";

/** Longest notes preview shown when hovering a slide's sticky note. */
const NOTES_PREVIEW_LENGTH = 120;

/**
 * A small sticky note stuck to the corner of a slide thumbnail, so slides
 * with speaker notes stand out. Hovering it previews the notes.
 */
function SlideNotesSticker({ notes }: { notes: string }) {
  const trimmed = notes.trim();
  const preview =
    trimmed.length > NOTES_PREVIEW_LENGTH
      ? `${trimmed.slice(0, NOTES_PREVIEW_LENGTH)}…`
      : trimmed;
  return (
    <span
      className="absolute -right-1.5 -bottom-1.5 flex size-4 flex-col justify-center gap-[2px] rounded-[2px] bg-amber-300 px-[3px] shadow-sm ring-1 ring-amber-500/40 dark:bg-amber-400"
      title={`Notes: ${preview}`}
    >
      <span className="h-px w-full bg-amber-800/50" />
      <span className="h-px w-full bg-amber-800/50" />
      <span className="h-px w-2/3 bg-amber-800/50" />
      <span className="sr-only">Has speaker notes</span>
    </span>
  );
}

/**
 * The TypeScript logo stuck to the top corner of a slide thumbnail, sized
 * like the notes and typography stickers, for slides showing uploaded TSX
 * widgets. Hovering it lists them.
 */
function SlideWidgetSticker({ names }: { names: string[] }) {
  return (
    <span
      className="absolute -top-1.5 -right-1.5 flex size-4 rounded-[2px] shadow-sm"
      title={`Widgets: ${names.join(", ")}`}
    >
      <Typescript aria-hidden className="size-full" />
      <span className="sr-only">Has widgets: {names.join(", ")}</span>
    </span>
  );
}

/** What a slide's own typography changes, e.g. "Heading: Lora, Size". */
function describeTypographyOverride(typography: TypographyOverride): string {
  const parts: string[] = [];
  for (const role of TYPESET_FONT_ROLES) {
    const fontId = typography[role.value];
    if (fontId) {
      parts.push(`${role.label}: ${getSlideFont(fontId).label}`);
    }
  }
  const rhythm = (["size", "leading", "flow", "measure"] as const).filter(
    (setting) => typography[setting] !== undefined
  );
  for (const setting of rhythm) {
    parts.push(setting.charAt(0).toUpperCase() + setting.slice(1));
  }
  return parts.join(", ");
}

/**
 * A small "Aa" sticker stuck to the corner of a slide thumbnail, matching
 * the notes sticker, for slides with their own typography. It is set in the
 * slide's heading font when it changes one; hovering lists what it changes.
 */
function SlideTypographySticker({
  typography,
}: {
  typography: TypographyOverride;
}) {
  return (
    <span
      className="absolute -bottom-1.5 -left-1.5 flex h-4 items-center rounded-[2px] bg-sky-200 px-1 font-semibold text-[9px] text-sky-900 leading-none shadow-sm ring-1 ring-sky-500/40 dark:bg-sky-300"
      style={
        typography.heading
          ? { fontFamily: getSlideFontFamily(typography.heading) }
          : undefined
      }
      title={`Own typography: ${describeTypographyOverride(typography)}`}
    >
      Aa
      <span className="sr-only"> Has its own typography</span>
    </span>
  );
}

interface WriteLayoutPaneProps {
  activeDeckId: string | null;
  activeSlide: SlideLayout | undefined;
  activeSlideIndex: number;
  /** Typography shown on the canvas: the saved one plus any hover preview. */
  canvasTypography: DeckTypography;
  decks: Deck[];
  deckWidgets: Deck["widgets"];
  mdx: string;
  /** The sidebar's Notes row, which opens the selected slide's notes dialog. */
  notes: NotesRowControls | undefined;
  onAddElement: Parameters<typeof DeckSidebar>[0]["onAddElement"];
  onAddSlide: () => void;
  /** Adds a slide for each markdown section that no slide shows yet. */
  onAddUnplacedSections: () => void;
  onDeleteAllDecks: () => void | Promise<void>;
  onDeleteDeck: (id: string) => void | Promise<void>;
  onDeleteSlide: (index: number) => void;
  /** Points the Fonts panel back at the whole deck. */
  onEditDeckTypography: () => void;
  onLayoutChange: (canvasLayout: SlideLayout["canvasLayout"]) => void;
  onRenameDeck: (id: string, newTitle: string) => void;
  onSelectDeck: (id: string) => void;
  onSelectSlide: (index: number) => void;
  slides: SlideLayout[];
  typesetControls: TypesetPanelControls;
  /** Whether Fonts edits the whole deck or only the selected slide. */
  typographyScope: TypographyScope;
  unplacedSectionCount: number;
  /** Uploaded TSX widgets, shown in the sidebar's Widgets row. */
  widgets: WidgetsPanelControls;
}

export function WriteLayoutPane({
  typesetControls,
  canvasTypography,
  activeDeckId,
  activeSlide,
  activeSlideIndex,
  deckWidgets,
  decks,
  mdx,
  onAddElement,
  onAddSlide,
  onAddUnplacedSections,
  onDeleteAllDecks,
  onDeleteDeck,
  onDeleteSlide,
  onEditDeckTypography,
  onLayoutChange,
  notes,
  widgets,
  onRenameDeck,
  onSelectDeck,
  onSelectSlide,
  slides,
  typographyScope,
  unplacedSectionCount,
}: WriteLayoutPaneProps) {
  const isDeckScope = typographyScope === "deck";
  return (
    <div className="flex min-h-0 flex-1">
      <DeckSidebar
        activeDeckId={activeDeckId}
        decks={decks}
        notes={notes}
        onAddElement={onAddElement}
        onDeleteAllDecks={onDeleteAllDecks}
        onDeleteDeck={onDeleteDeck}
        onRenameDeck={onRenameDeck}
        onSelectDeck={onSelectDeck}
        showElementActions
        typesetControls={typesetControls}
        widgets={widgets}
      />

      <aside className="flex w-36 shrink-0 flex-col border-r bg-background">
        <div className="flex h-9 shrink-0 items-center border-b px-3">
          <button
            aria-pressed={isDeckScope}
            className={`font-semibold text-[10px] uppercase leading-none transition-colors hover:text-foreground ${
              isDeckScope ? "text-foreground" : "text-muted-foreground"
            }`}
            onClick={onEditDeckTypography}
            title="Edit fonts for all slides"
            type="button"
          >
            Slides
          </button>
        </div>
        <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto p-2">
          {slides.length === 0 && (
            <p className="text-[10px] text-muted-foreground">No slides yet.</p>
          )}
          {slides.map((slide, i) => (
            <div
              className={`group relative rounded border p-2 transition-colors ${
                i === activeSlideIndex
                  ? "border-primary"
                  : "border-border hover:border-primary/40 hover:bg-accent/40 has-[button:focus-visible]:border-primary/40 has-[button:focus-visible]:bg-accent/40"
              }`}
              key={slide.id}
            >
              <Button
                className="h-auto w-full p-1 hover:bg-transparent"
                onClick={() => onSelectSlide(i)}
                variant="ghost"
              >
                <div className="w-full space-y-0.5">
                  <div
                    className={`relative aspect-4/3 w-full rounded-sm border p-1 transition-colors ${
                      i === activeSlideIndex
                        ? "border-primary"
                        : "border-border group-hover:border-primary/40"
                    }`}
                  >
                    <div className="h-full w-full space-y-1 rounded-[2px] border border-border/70 p-1">
                      <div className="h-1 w-2/3 rounded-[2px] border border-border/70" />
                      <div className="h-1 w-1/2 rounded-[2px] border border-border/70" />
                      <div className="h-4 w-full rounded-[2px] border border-border/70" />
                    </div>
                    {slide.typography && (
                      <SlideTypographySticker typography={slide.typography} />
                    )}
                    {slide.speakerNotes?.trim() && (
                      <SlideNotesSticker notes={slide.speakerNotes} />
                    )}
                    {getWidgetBoxNames(slide.canvasLayout).length > 0 && (
                      <SlideWidgetSticker
                        names={getWidgetBoxNames(slide.canvasLayout)}
                      />
                    )}
                  </div>
                  <p
                    className={`flex items-center justify-center gap-1 font-medium text-[10px] transition-colors ${
                      i === activeSlideIndex
                        ? "text-foreground"
                        : "text-muted-foreground group-hover:text-foreground"
                    }`}
                  >
                    Slide {i + 1}
                  </p>
                </div>
              </Button>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-1.5 border-t p-2">
          <Button
            className="w-full"
            onClick={onAddSlide}
            size="sm"
            variant="default"
          >
            <Plus />
            Add Slide
          </Button>
          <Button
            className="w-full"
            disabled={slides.length <= 1}
            onClick={() => onDeleteSlide(activeSlideIndex)}
            size="sm"
            title={
              slides.length <= 1
                ? "A deck needs at least one slide"
                : `Delete slide ${activeSlideIndex + 1}`
            }
            variant="destructive"
          >
            <Trash />
            Delete Slide
          </Button>
        </div>
      </aside>

      <div className="min-w-0 flex-1 overflow-hidden">
        {slides.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground text-sm">
            {unplacedSectionCount > 0 && (
              <Button onClick={onAddUnplacedSections}>
                <Plus size={14} /> Create slides from markdown
              </Button>
            )}
            <Button onClick={onAddSlide} variant="outline">
              <Plus size={14} /> Add a blank slide
            </Button>
          </div>
        ) : (
          <LayoutCanvas
            initialLayout={activeSlide?.canvasLayout ?? []}
            key={activeSlide?.id ?? "empty"}
            mdx={mdx}
            onLayoutChange={onLayoutChange}
            qrPath={activeDeckId ? `/api/notes-qr/${activeDeckId}` : undefined}
            showSectionsSidebar
            typography={canvasTypography}
            uploadedWidgets={deckWidgets.map((widget) => ({
              compiledJs: widget.compiledJs,
              componentName: widget.componentName,
            }))}
          />
        )}
      </div>
    </div>
  );
}
