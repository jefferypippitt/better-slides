"use client";

import {
  addTransitionType,
  startTransition,
  useEffect,
  useRef,
  useState,
} from "react";

import { SLIDE_BACK_TYPE, SLIDE_FORWARD_TYPE } from "@/lib/deck-transitions";
import { cn } from "@/lib/utils";
import LandingMdxEditor from "../landing-mdx-editor";
import { HERO_DOC, HERO_SECTIONS } from "./hero-demo-data";
import HeroPresentation from "./hero-presentation";

const AUTOPLAY_MS = 4800;
/** Hovering the demo or keyboard focus inside it holds the current slide. */
const PAUSED_SELECTOR = ":hover, :has(:focus-visible)";
/**
 * The hero is the first sticky section; once the page scrolls at all, the
 * next section starts covering it. Past this many pixels the demo counts as
 * off screen.
 */
const HERO_SCROLL_TOLERANCE_PX = 4;

/**
 * Whether the demo is the section on screen. A view transition paints above
 * the whole page, so playing one while another section covers the hero would
 * show the slide on top of that section.
 */
function isDemoOnScreen(root: HTMLElement | null): boolean {
  if (!root || document.visibilityState !== "visible") {
    return false;
  }
  if (window.scrollY > HERO_SCROLL_TOLERANCE_PX) {
    return false;
  }
  // display: none (the copy for the other breakpoint) has no boxes.
  return root.getClientRects().length > 0;
}

interface HeroDemoCanvasProps {
  readonly compact?: boolean;
}

/**
 * The hero demo: an MDX file whose sections drive the live slide beside it.
 * It plays through the deck on its own while the hero is on screen (not with
 * reduced motion); hovering or keyboard focus pauses it, and clicking a
 * section jumps to its slide.
 */
export default function HeroDemoCanvas({
  compact = false,
}: HeroDemoCanvasProps) {
  const rootRef = useRef<HTMLElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  // Same as the presenter: a transition typed with its direction, so the
  // slide's <ViewTransition> plays the preset forward or back. Off screen it
  // changes without a transition, so nothing paints over other sections.
  const goTo = (index: number, direction: 1 | -1) => {
    if (!isDemoOnScreen(rootRef.current)) {
      setActiveIndex(index);
      return;
    }
    startTransition(() => {
      addTransitionType(direction === 1 ? SLIDE_FORWARD_TYPE : SLIDE_BACK_TYPE);
      setActiveIndex(index);
    });
  };

  const select = (index: number) => {
    if (index !== activeIndex) {
      goTo(index, index > activeIndex ? 1 : -1);
    }
  };

  // Restarts whenever the slide changes, so a click gets a full interval.
  // biome-ignore lint/correctness/useExhaustiveDependencies: goTo is recreated each render; activeIndex drives the timer
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const timer = window.setInterval(() => {
      const root = rootRef.current;
      if (!isDemoOnScreen(root) || root?.matches(PAUSED_SELECTOR)) {
        return;
      }
      goTo((activeIndex + 1) % HERO_SECTIONS.length, 1);
    }, AUTOPLAY_MS);

    return () => window.clearInterval(timer);
  }, [activeIndex]);

  return (
    <figure
      aria-label="Example: a Markdown file and the slides it becomes"
      className={cn(
        "@container relative m-0 w-full",
        compact ? "max-w-none" : "max-w-[min(100%,calc((100svh-12.5rem)*1.08))]"
      )}
      ref={rootRef}
    >
      {compact ? (
        <div className="aspect-video w-full">
          <HeroPresentation
            activeIndex={activeIndex}
            transitionName={compact ? "hero-slide-compact" : "hero-slide"}
          />
        </div>
      ) : (
        // Editor and slide are the same 16:9 size, staggered on a diagonal.
        <div className="relative aspect-[100/93.3] w-full">
          <div className="absolute top-0 left-0 aspect-video w-[84%]">
            <LandingMdxEditor
              active={activeIndex}
              className="h-full"
              doc={HERO_DOC}
              onSelect={select}
            />
          </div>

          <div className="absolute right-0 bottom-0 aspect-video w-[84%]">
            <HeroPresentation
              activeIndex={activeIndex}
              transitionName={compact ? "hero-slide-compact" : "hero-slide"}
            />
          </div>
        </div>
      )}
    </figure>
  );
}
