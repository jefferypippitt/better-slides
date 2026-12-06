import { type ReactNode, ViewTransition } from "react";
import {
  getSlideTransitionClasses,
  type SlideTransitionId,
} from "@/lib/deck-transitions";

/** One name for every slide, so each change pairs the old slide with the new. */
const PRESENT_SLIDE_NAME = "present-slide";

interface SlideTransitionFrameProps {
  children: ReactNode;
  /** The slide's page; a new key makes each slide its own boundary. */
  page: string;
  transition: SlideTransitionId;
}

/**
 * Animates a change of presented slide with the deck's transition preset.
 * Slides share a route, so the outgoing and incoming slide are paired by
 * name (`share`) rather than relying on enter/exit; the direction comes from
 * the transition type the deck adds when it navigates.
 */
export function SlideTransitionFrame({
  children,
  page,
  transition,
}: SlideTransitionFrameProps) {
  return (
    <ViewTransition
      default="none"
      key={page}
      name={PRESENT_SLIDE_NAME}
      share={getSlideTransitionClasses(transition)}
    >
      {children}
    </ViewTransition>
  );
}
