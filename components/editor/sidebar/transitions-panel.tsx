"use client";

import {
  ArrowCounterClockwiseIcon,
  CaretLeftIcon,
  CaretRightIcon,
} from "@phosphor-icons/react";
import {
  addTransitionType,
  startTransition,
  useState,
  ViewTransition,
} from "react";
import { flushSync } from "react-dom";
import { SidePanel } from "@/components/editor/sidebar/panel-card";
import {
  SaveStyleButton,
  type StyleDraftControls,
} from "@/components/editor/sidebar/style-draft-bar";
import { Button } from "@/components/ui/button";
import {
  getSlideTransitionClasses,
  SLIDE_BACK_TYPE,
  SLIDE_FORWARD_TYPE,
  SLIDE_TRANSITIONS,
  type SlideTransitionId,
} from "@/lib/deck-transitions";

export const TRANSITIONS_PANEL_ID = "deck-transitions-panel";

/** Square corners for the preview, unlike the rounded presentation frame. */
const PREVIEW_CLASS = "vt-preview";

export interface TransitionsPanelControls {
  /** Whether the deck or any slide differs from the default transition. */
  canResetAll: boolean;
  /** Unsaved changes, saved together with Fonts. */
  draft: StyleDraftControls;
  /** Sets the transition in the current scope; null makes the slide follow the deck. */
  onChange: (transition: SlideTransitionId | null) => void;
  /** The default transition on every slide, unsaved until Save. */
  onResetAll: () => void;
  /** "slide" edits the selected slide on top of the deck, as Fonts does. */
  scope: "deck" | "slide";
  /** The selected slide's name; without one only deck scope is offered. */
  slideLabel?: string;
  /** The transition the current scope plays. */
  value: SlideTransitionId;
}

/**
 * Skeleton widths for the mock slides the preview steps through. Each slide
 * differs a little so the movement between them is easy to see.
 */
const PREVIEW_SLIDES = [
  { title: "w-3/5", lines: ["w-4/5", "w-2/3"] },
  { title: "w-2/5", lines: ["w-3/4", "w-1/2"] },
  { title: "w-1/2", lines: ["w-2/3", "w-3/5"] },
] as const;

function PreviewSlide({ index }: { index: number }) {
  const slide = PREVIEW_SLIDES[index];
  return (
    <div
      aria-hidden
      className="relative flex aspect-video w-full flex-col justify-center gap-2 overflow-hidden rounded-none border bg-background p-4"
    >
      {/* Outlined slide number behind the skeleton, e.g. "01". */}
      <span className="pointer-events-none absolute right-2.5 bottom-2 select-none font-mono font-semibold text-3xl text-transparent leading-none opacity-20 [-webkit-text-stroke:1px_var(--color-foreground)]">
        {String(index + 1).padStart(2, "0")}
      </span>
      <span
        className={`relative h-2.5 rounded-none bg-foreground/25 ${slide.title}`}
      />
      {slide.lines.map((width) => (
        <span
          className={`relative h-1.5 rounded-none bg-foreground/10 ${width}`}
          key={width}
        />
      ))}
    </div>
  );
}

function getPreviewClasses(id: SlideTransitionId) {
  const classes = getSlideTransitionClasses(id);
  return {
    default: `${classes.default} ${PREVIEW_CLASS}`,
    [SLIDE_FORWARD_TYPE]: `${classes[SLIDE_FORWARD_TYPE]} ${PREVIEW_CLASS}`,
    [SLIDE_BACK_TYPE]: `${classes[SLIDE_BACK_TYPE]} ${PREVIEW_CLASS}`,
  };
}

function OptionButton({
  label,
  onClick,
  selected,
}: {
  label: string;
  onClick: () => void;
  selected: boolean;
}) {
  return (
    <button
      aria-pressed={selected}
      className={`rounded-md border px-2 py-1.5 text-left font-medium text-xs transition-colors ${
        selected ? "bg-accent/60" : "hover:bg-accent/30"
      }`}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}

/**
 * Picks how the deck moves between slides when presenting, for the whole
 * deck or, with a slide selected in Layout, for how that slide enters. The preview at
 * the top runs the same view transition the presentation uses, so choosing
 * a preset (or stepping with the arrows) shows exactly what it will look like.
 */
export function TransitionsPanel({
  controls,
}: {
  controls: TransitionsPanelControls;
}) {
  const { canResetAll, draft, onChange, onResetAll, scope, slideLabel, value } =
    controls;
  const [previewIndex, setPreviewIndex] = useState(0);
  const isSlideScope = scope === "slide" && Boolean(slideLabel);

  function step(direction: 1 | -1) {
    startTransition(() => {
      addTransitionType(direction === 1 ? SLIDE_FORWARD_TYPE : SLIDE_BACK_TYPE);
      setPreviewIndex(
        (current) =>
          (current + direction + PREVIEW_SLIDES.length) % PREVIEW_SLIDES.length
      );
    });
  }

  function choose(transition: SlideTransitionId | null) {
    // The slide on screen takes the new preset first, then the preview moves
    // forward in its own transition so both slides animate with it.
    flushSync(() => onChange(transition));
    step(1);
  }

  return (
    <SidePanel
      actions={
        <>
          <SaveStyleButton draft={draft} />
          <Button
            disabled={!canResetAll}
            onClick={onResetAll}
            size="sm"
            title="Default transition on every slide"
            variant="ghost"
          >
            Reset All
            <ArrowCounterClockwiseIcon data-icon="inline-end" />
          </Button>
        </>
      }
      id={TRANSITIONS_PANEL_ID}
      label="Slide transitions"
    >
      <div className="flex flex-col gap-1.5 pb-1">
        <ViewTransition
          default="none"
          key={previewIndex}
          name="transition-preview"
          share={getPreviewClasses(value)}
        >
          <PreviewSlide index={previewIndex} />
        </ViewTransition>
        <div className="flex items-center justify-between">
          <Button
            aria-label="Preview previous slide"
            onClick={() => step(-1)}
            size="icon-sm"
            variant="ghost"
          >
            <CaretLeftIcon size={14} />
          </Button>
          <span className="text-[10px] text-muted-foreground">Preview</span>
          <Button
            aria-label="Preview next slide"
            onClick={() => step(1)}
            size="icon-sm"
            variant="ghost"
          >
            <CaretRightIcon size={14} />
          </Button>
        </div>
      </div>

      <fieldset
        aria-label={
          isSlideScope
            ? `${slideLabel} transition`
            : "Transition for all slides"
        }
        className="flex flex-col gap-1.5"
      >
        {SLIDE_TRANSITIONS.map((transition) => (
          <OptionButton
            key={transition.id}
            label={transition.label}
            onClick={() => choose(transition.id)}
            // The transition this slide (or the deck) uses lights up by its
            // own name, whether it is the deck's or set for this slide.
            selected={transition.id === value}
          />
        ))}
      </fieldset>
    </SidePanel>
  );
}
