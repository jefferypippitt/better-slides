import { ViewTransition } from "react";

import {
  getSlideTransitionClasses,
  SLIDE_BACK_TYPE,
  SLIDE_FORWARD_TYPE,
  type SlideTransitionId,
} from "@/lib/deck-transitions";
import {
  DEFAULT_DECK_TYPOGRAPHY,
  getDeckTypographyStyle,
} from "@/lib/deck-typeset";
import { ACME_REVENUE, ACME_SNAPSHOT, HERO_SECTIONS } from "./hero-demo-data";
import HeroRevenueChart from "./hero-revenue-chart";

/** The preset the hero plays: the same view transition decks use. */
export const HERO_SLIDE_TRANSITION: SlideTransitionId = "slide";

/**
 * Same frame and markdown classes as a presented markdown slide
 * (app/(app)/present/[deckId]/[page]/page.tsx), with the default deck
 * typography, left-aligned. Padding and type scale with the frame instead of
 * the viewport.
 */
export const SLIDE_FRAME_STYLE = getDeckTypographyStyle(
  DEFAULT_DECK_TYPOGRAPHY
);
export const SLIDE_MARKDOWN_CLASSES = "typeset typeset-slide";
/** The slide card: one bordered frame. */
export const SLIDE_FRAME_CLASSES =
  "slide-view @container relative overflow-hidden border border-border bg-editor-surface";

/** Square corners, like the editor's transition preview. */
const TRANSITION_CLASSES = (() => {
  const classes = getSlideTransitionClasses(HERO_SLIDE_TRANSITION);
  return {
    default: `${classes.default} vt-preview`,
    [SLIDE_FORWARD_TYPE]: `${classes[SLIDE_FORWARD_TYPE]} vt-preview`,
    [SLIDE_BACK_TYPE]: `${classes[SLIDE_BACK_TYPE]} vt-preview`,
  };
})();

function SnapshotSlide() {
  return (
    <div className={SLIDE_MARKDOWN_CLASSES}>
      <h1>{ACME_SNAPSHOT.heading}</h1>
      <p>{ACME_SNAPSHOT.summary}</p>
      <ul>
        {ACME_SNAPSHOT.bullets.map((bullet) => (
          <li key={bullet}>{bullet}</li>
        ))}
      </ul>
    </div>
  );
}

function RevenueSlide() {
  return (
    <div className={`${SLIDE_MARKDOWN_CLASSES} w-full`}>
      <h2>{ACME_REVENUE.heading}</h2>
      <p>{ACME_REVENUE.description}</p>
      <div className="not-typeset mt-(--typeset-flow) h-[31cqw] w-full">
        <HeroRevenueChart />
      </div>
    </div>
  );
}

const SLIDES = [SnapshotSlide, RevenueSlide] as const;

interface HeroPresentationProps {
  readonly activeIndex: number;
  /** View transition names must be unique on the page (desktop + mobile). */
  readonly transitionName: string;
}

/**
 * The rendered slide for the active MDX section. Slide changes run through
 * `<ViewTransition>` with a deck transition preset, as in the presenter.
 */
export default function HeroPresentation({
  activeIndex,
  transitionName,
}: HeroPresentationProps) {
  const Slide = SLIDES[activeIndex] ?? SnapshotSlide;
  const section = HERO_SECTIONS[activeIndex];

  return (
    <div
      className={`${SLIDE_FRAME_CLASSES} h-full w-full`}
      style={SLIDE_FRAME_STYLE}
    >
      {/* Only the content transitions; the frame stays put. */}
      <ViewTransition
        default="none"
        key={section?.id}
        name={transitionName}
        share={TRANSITION_CLASSES}
      >
        {/* Mirrors the <Slide align="left"> primitive. */}
        <div className="relative flex h-full w-full flex-col justify-center overflow-hidden px-[8cqw] py-[4cqw] text-[2.6cqw]">
          <Slide />
        </div>
      </ViewTransition>
    </div>
  );
}
