"use client";

import {
  addTransitionType,
  startTransition,
  useEffect,
  useRef,
  useState,
} from "react";

import { SLIDE_FORWARD_TYPE } from "@/lib/deck-transitions";
import { HERO_SLIDES } from "./hero-demo-data";
import HeroPresentation from "./hero-presentation";

/** Key delays, cycled through so the typing has an uneven, human rhythm. */
const KEY_RHYTHM_MS = [22, 34, 26, 18, 40, 24, 30, 20, 36] as const;
/** Added after a comma, colon or full stop. */
const PUNCTUATION_MS = 130;
const PUNCTUATION = /[,.:] $/;
/** How long a new slide's heading stays Markdown; outlasts the transition. */
const SLIDE_START_MS = 600;
/** A finished line of Markdown rests this long before it is rendered. */
const LINE_END_MS = 260;
/** After a line is rendered, before the next one starts. */
const LINE_START_MS = 220;
const FINISHED_SLIDE_MS = 4200;
/** How soon to look again while the demo is off screen or held. */
const RECHECK_MS = 400;
/**
 * The hero is the first sticky section; once the page scrolls at all, the
 * next section starts covering it.
 */
const HERO_SCROLL_TOLERANCE_PX = 4;

export interface TypingPosition {
  /** Characters typed on the current line. */
  readonly chars: number;
  /** The line being typed; every line before it is rendered. */
  readonly line: number;
  readonly slide: number;
}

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

/** A slide opens with its heading already typed, so it is never empty. */
function getSlideStart(slide: number): TypingPosition {
  return { slide, line: 0, chars: HERO_SLIDES[slide]?.lines[0].length ?? 0 };
}

/** The next key press, rendered line or slide, and how long until it. */
function getNextStep({ chars, line, slide }: TypingPosition): {
  delay: number;
  next: TypingPosition;
} {
  const lines = HERO_SLIDES[slide]?.lines ?? [];
  const current = lines[line];
  if (current === undefined) {
    return {
      delay: FINISHED_SLIDE_MS,
      next: getSlideStart((slide + 1) % HERO_SLIDES.length),
    };
  }
  if (chars >= current.length) {
    return {
      delay: line === 0 ? SLIDE_START_MS : LINE_END_MS,
      next: { slide, line: line + 1, chars: 0 },
    };
  }
  let delay: number = KEY_RHYTHM_MS[chars % KEY_RHYTHM_MS.length] ?? 0;
  if (PUNCTUATION.test(current.slice(0, chars))) {
    delay += PUNCTUATION_MS;
  }
  if (chars === 0) {
    delay = LINE_START_MS;
  }
  return { delay, next: { slide, line, chars: chars + 1 } };
}

interface HeroDemoCanvasProps {
  readonly compact?: boolean;
}

/**
 * The hero demo: slides that write themselves. Each opens with its heading
 * typed; the lines below follow. A line is typed as Markdown
 * in the slide's own typography; its marker fades once it is done. Hovering
 * holds a finished slide. With reduced motion the slide is simply finished.
 */
export default function HeroDemoCanvas({
  compact = false,
}: HeroDemoCanvasProps) {
  const rootRef = useRef<HTMLElement>(null);
  const [position, setPosition] = useState<TypingPosition>(() =>
    getSlideStart(0)
  );

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const line = HERO_SLIDES[0]?.lines.length ?? 0;
      setPosition((current) =>
        current.line === line ? current : { slide: 0, line, chars: 0 }
      );
      return;
    }

    const { delay, next } = getNextStep(position);
    const isSlideChange = next.slide !== position.slide;
    let timer = 0;

    const advance = () => {
      const root = rootRef.current;
      const isHeld = isSlideChange && root?.matches(":hover");
      if (isHeld || !isDemoOnScreen(root)) {
        timer = window.setTimeout(advance, RECHECK_MS);
        return;
      }
      if (!isSlideChange) {
        setPosition(next);
        return;
      }
      // Same as the presenter: a typed transition plays the slide's preset.
      startTransition(() => {
        addTransitionType(SLIDE_FORWARD_TYPE);
        setPosition(next);
      });
    };

    timer = window.setTimeout(advance, delay);
    return () => window.clearTimeout(timer);
  }, [position]);

  return (
    <figure
      aria-label="Example: a slide being written in Markdown"
      // Fills its column like the other sections' panels, unless the screen is too short.
      className="m-0 aspect-video w-full max-w-[calc((100svh-12rem)*16/9)]"
      ref={rootRef}
    >
      <HeroPresentation
        position={position}
        transitionName={compact ? "hero-slide-compact" : "hero-slide"}
      />
    </figure>
  );
}
