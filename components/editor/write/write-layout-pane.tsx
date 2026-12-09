"use client";

import {
  ArrowsLeftRightIcon,
  Plus,
  PresentationIcon,
} from "@phosphor-icons/react";
import {
  type DeckActionsControls,
  DeckSidebar,
  type NotesRowControls,
} from "@/components/editor/deck-sidebar";
import { LayoutCanvas } from "@/components/editor/layout-canvas";
import type { TransitionsPanelControls } from "@/components/editor/sidebar/transitions-panel";
import type {
  TypesetPanelControls,
  TypographyScope,
} from "@/components/editor/sidebar/typeset-panel";
import type { WidgetsPanelControls } from "@/components/editor/sidebar/widgets-panel";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  getSlideTransition,
  type SlideTransitionId,
} from "@/lib/deck-transitions";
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

/** One look for every thumbnail sticker: a small greyscale square. */
const STICKER_CLASSES =
  "flex size-4 shrink-0 items-center justify-center rounded-[2px] bg-foreground text-background shadow-sm";

/**
 * A small sticky note under a slide thumbnail, so slides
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
      className={`${STICKER_CLASSES} flex-col gap-[2px] px-[3px]`}
      title={`Notes: ${preview}`}
    >
      <span className="h-px w-full bg-background/70" />
      <span className="h-px w-full bg-background/70" />
      <span className="h-px w-2/3 bg-background/70" />
      <span className="sr-only">Has speaker notes</span>
    </span>
  );
}

/**
 * A "TS" sticker under a slide thumbnail, sized
 * like the notes and typography stickers, for slides showing uploaded TSX
 * widgets. Hovering it lists them.
 */
function SlideWidgetSticker({ names }: { names: string[] }) {
  return (
    <span
      className={`${STICKER_CLASSES} text-[7px] leading-none`}
      title={`Widgets: ${names.join(", ")}`}
    >
      <span aria-hidden>TS</span>
      <span className="sr-only">Has widgets: {names.join(", ")}</span>
    </span>
  );
}

/**
 * A small transition sticker under a slide
 * thumbnail, matching the other stickers, for slides that enter with their
 * own transition. Hovering it names the transition.
 */
function SlideTransitionSticker({
  transition,
}: {
  transition: SlideTransitionId;
}) {
  const { label } = getSlideTransition(transition);
  return (
    <span className={STICKER_CLASSES} title={`Transition: ${label}`}>
      <ArrowsLeftRightIcon aria-hidden size={10} />
      <span className="sr-only">Enters with {label}</span>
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
 * A small "Aa" sticker under a slide thumbnail, matching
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
      className={`${STICKER_CLASSES} text-[8px] leading-none`}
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

/**
 * The row of stickers under a slide's name: what the slide sets for itself
 * (typography, transition) and what it carries (notes, TSX widgets).
 */
function SlideStickers({ slide }: { slide: SlideLayout }) {
  const widgetNames = getWidgetBoxNames(slide.canvasLayout);
  const hasNotes = Boolean(slide.speakerNotes?.trim());
  // "None" means no animation, so it gets no sticker.
  const hasTransition =
    Boolean(slide.transition) && slide.transition !== "none";
  if (
    !(slide.typography || hasTransition || hasNotes) &&
    widgetNames.length === 0
  ) {
    return null;
  }
  return (
    <div className="flex items-center justify-center gap-1 pt-0.5">
      {slide.typography && (
        <SlideTypographySticker typography={slide.typography} />
      )}
      {hasTransition && slide.transition && (
        <SlideTransitionSticker transition={slide.transition} />
      )}
      {hasNotes && <SlideNotesSticker notes={slide.speakerNotes ?? ""} />}
      {widgetNames.length > 0 && <SlideWidgetSticker names={widgetNames} />}
    </div>
  );
}

/**
 * Clears what slides set for themselves: transitions, typography and speaker
 * notes, on every slide and for the deck. Notes are the presenter's own
 * writing, so it asks first.
 */
function ResetAllSlidesButton({
  disabled,
  onReset,
}: {
  disabled: boolean;
  onReset: () => void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          className="w-full"
          disabled={disabled}
          size="sm"
          title="Clear transitions, fonts and notes on every slide"
          variant="outline"
        >
          Reset All
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reset all slides?</AlertDialogTitle>
          <AlertDialogDescription>
            Every slide goes back to the default transition and fonts, and all
            speaker notes are deleted. Slide layouts are kept. This cannot be
            undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onReset} variant="destructive">
            Reset All
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

interface WriteLayoutPaneProps {
  /** Write/Layout, New deck, Save and Present, shown in the sidebar. */
  actions: DeckActionsControls;
  activeDeckId: string | null;
  activeSlide: SlideLayout | undefined;
  activeSlideIndex: number;
  /** Whether any slide or the deck has a transition, fonts or notes to clear. */
  canResetAllSlides: boolean;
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
  /** Clears transitions, typography and notes on every slide and the deck. */
  onResetAllSlides: () => void;
  onSelectDeck: (id: string) => void;
  onSelectSlide: (index: number) => void;
  slides: SlideLayout[];
  transitionControls: TransitionsPanelControls;
  typesetControls: TypesetPanelControls;
  /** Whether Fonts edits the whole deck or only the selected slide. */
  typographyScope: TypographyScope;
  unplacedSectionCount: number;
  /** Uploaded TSX widgets, shown in the sidebar's Widgets row. */
  widgets: WidgetsPanelControls;
}

export function WriteLayoutPane({
  typesetControls,
  actions,
  transitionControls,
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
  onResetAllSlides,
  canResetAllSlides,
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
        actions={actions}
        activeDeckId={activeDeckId}
        decks={decks}
        notes={notes}
        onAddElement={onAddElement}
        onDeleteAllDecks={onDeleteAllDecks}
        onDeleteDeck={onDeleteDeck}
        onRenameDeck={onRenameDeck}
        onSelectDeck={onSelectDeck}
        showElementActions
        transitionControls={transitionControls}
        typesetControls={typesetControls}
        widgets={widgets}
      />

      <aside className="flex w-56 shrink-0 flex-col border-r bg-background">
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
                    {/* Outlined mono slide number, like the transition preview's. */}
                    <span
                      className={`absolute top-1.5 right-2 font-mono text-[10px] text-transparent leading-none transition-colors ${
                        i === activeSlideIndex
                          ? "[-webkit-text-stroke:0.5px_var(--color-foreground)]"
                          : "[-webkit-text-stroke:0.5px_var(--color-muted-foreground)] group-hover:[-webkit-text-stroke:0.5px_var(--color-foreground)]"
                      }`}
                    >
                      <span aria-hidden>{String(i + 1).padStart(2, "0")}</span>
                      <span className="sr-only">Slide {i + 1}</span>
                    </span>
                  </div>
                  <SlideStickers slide={slide} />
                </div>
              </Button>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-1.5 border-t p-2">
          {/* Headings written after the deck already had slides aren't on
              any slide yet; this adds one slide for each. */}
          {unplacedSectionCount > 0 && slides.length > 0 && (
            <Button
              className="w-full"
              onClick={onAddUnplacedSections}
              size="sm"
              title="Add a slide for each markdown section not on a slide yet"
              variant="outline"
            >
              Add {unplacedSectionCount} new{" "}
              {unplacedSectionCount === 1 ? "section" : "sections"}
            </Button>
          )}
          <Button
            className="w-full"
            onClick={onAddSlide}
            size="sm"
            variant="default"
          >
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
            Delete Slide
          </Button>
          <ResetAllSlidesButton
            disabled={!canResetAllSlides}
            onReset={onResetAllSlides}
          />
        </div>
      </aside>

      <div className="min-w-0 flex-1 overflow-hidden">
        {slides.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground text-sm">
            {unplacedSectionCount > 0 && (
              <Button onClick={onAddUnplacedSections} size="sm">
                Create Slides from Markdown
                <Plus data-icon="inline-end" />
              </Button>
            )}
            <Button onClick={onAddSlide} size="sm" variant="outline">
              Add a Blank Slide
              <Plus data-icon="inline-end" />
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
            toolbarEnd={
              activeDeckId ? (
                <Button
                  disabled={actions.presenting}
                  onClick={actions.onPresent}
                  size="sm"
                >
                  {actions.presenting ? "Opening" : "Present"}
                  {actions.presenting ? (
                    <Spinner data-icon="inline-end" />
                  ) : (
                    <PresentationIcon data-icon="inline-end" />
                  )}
                </Button>
              ) : undefined
            }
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
