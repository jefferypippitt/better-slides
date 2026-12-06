import { addTransitionType, startTransition } from "react";
import {
  SLIDE_BACK_TYPE,
  SLIDE_FORWARD_TYPE,
  SLIDE_TRANSITION_MS,
} from "@/lib/deck-transitions";

type SlideDirection = "forward" | "backward";
interface TransitionRouter {
  push: (href: string) => void;
}
interface NavigationRequest {
  direction: SlideDirection;
  href: string;
  router: TransitionRouter;
}

let isNavigating = false;
let isProcessingQueue = false;
type QueuedNavigation = NavigationRequest & {
  reject: (error: Error) => void;
  resolve: () => void;
};
const navigationQueue: QueuedNavigation[] = [];

async function runTransitionNavigation({
  direction,
  href,
  router,
}: NavigationRequest): Promise<void> {
  isNavigating = true;

  // The type tells the slide's <ViewTransition> which way to animate.
  startTransition(() => {
    addTransitionType(
      direction === "forward" ? SLIDE_FORWARD_TYPE : SLIDE_BACK_TYPE
    );
    router.push(href);
  });
  await new Promise((resolve) => setTimeout(resolve, SLIDE_TRANSITION_MS));

  isNavigating = false;
}

async function processNavigationQueue(): Promise<void> {
  if (isProcessingQueue) {
    return;
  }
  isProcessingQueue = true;

  try {
    while (navigationQueue.length > 0) {
      const nextNavigation = navigationQueue.shift();
      if (!nextNavigation) {
        break;
      }
      try {
        await runTransitionNavigation(nextNavigation);
        nextNavigation.resolve();
      } catch (error) {
        const wrappedError =
          error instanceof Error
            ? error
            : new Error("Slide transition navigation failed");
        nextNavigation.reject(wrappedError);
      }
    }
  } finally {
    isProcessingQueue = false;
  }
}

/**
 * Programmatic slide navigation as a React transition tagged with its
 * direction, so the slide's <ViewTransition> plays the deck's preset.
 * Uses stop-and-go logic: only one navigation at a time, next ones wait for completion.
 */
export function navigateSlideWithTransition({
  direction,
  href,
  router,
}: {
  direction: SlideDirection;
  href: string;
  router: TransitionRouter;
}): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    navigationQueue.push({ direction, href, reject, resolve, router });
    processNavigationQueue();
  });
}

export function canNavigate(): boolean {
  return !isNavigating && navigationQueue.length === 0 && !isProcessingQueue;
}

export function getIsNavigating(): boolean {
  return isNavigating || navigationQueue.length > 0 || isProcessingQueue;
}
