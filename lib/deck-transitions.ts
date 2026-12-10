/**
 * Slide transitions: how a deck moves from one slide to the next when
 * presenting. Each preset is a pair of view-transition classes, one per
 * direction, styled in `app/globals.css` under "Slide transitions".
 */

export const SLIDE_TRANSITIONS = [
  {
    id: "none",
    label: "None",
  },
  {
    id: "fade",
    label: "Fade",
  },
  {
    id: "slide",
    label: "Slide",
  },
  {
    id: "zoom",
    label: "Zoom",
  },
  {
    id: "rise",
    label: "Rise",
  },
  {
    id: "wipe",
    label: "Wipe",
  },
  {
    id: "flip",
    label: "Flip",
  },
  {
    id: "iris",
    label: "Iris",
  },
  {
    id: "cover",
    label: "Cover",
  },
  {
    id: "focus",
    label: "Focus",
  },
  {
    id: "drop",
    label: "Drop",
  },
] as const;

export type SlideTransitionId = (typeof SLIDE_TRANSITIONS)[number]["id"];

export const DEFAULT_SLIDE_TRANSITION: SlideTransitionId = "none";

/** Transition types the presenter adds to each slide change. */
export const SLIDE_FORWARD_TYPE = "slide-forward";
export const SLIDE_BACK_TYPE = "slide-back";

/**
 * How long one slide change runs; navigation waits this long before the
 * next one so quick key presses queue instead of cutting animations short.
 */
export const SLIDE_TRANSITION_MS = 450;

const TRANSITION_IDS = new Set<string>(SLIDE_TRANSITIONS.map((t) => t.id));

export function isSlideTransitionId(
  value: unknown
): value is SlideTransitionId {
  return typeof value === "string" && TRANSITION_IDS.has(value);
}

/** Stored or client input; anything unknown falls back to the default. */
export function normalizeSlideTransition(value: unknown): SlideTransitionId {
  return isSlideTransitionId(value) ? value : DEFAULT_SLIDE_TRANSITION;
}

export function getSlideTransition(id: SlideTransitionId) {
  return (
    SLIDE_TRANSITIONS.find((transition) => transition.id === id) ??
    SLIDE_TRANSITIONS[0]
  );
}

/** A slide's own transition; anything unknown means it follows the deck. */
export function normalizeSlideTransitionOverride(
  value: unknown
): SlideTransitionId | undefined {
  return isSlideTransitionId(value) ? value : undefined;
}

/** Class names by transition type, in the shape `<ViewTransition>` takes. */
export type SlideTransitionClasses = Record<
  "default" | typeof SLIDE_FORWARD_TYPE | typeof SLIDE_BACK_TYPE,
  string
>;

/**
 * The view-transition classes for a preset, by transition type. "vt-frame"
 * marks every slide, then the preset, then the direction so directional
 * presets can mirror. A change with no type (browser back/forward) has no
 * known direction, so it cross-fades.
 *
 * The browser animates a pair of slides with the incoming slide's classes,
 * so a slide's preset is how that slide enters. "None" is a class too, not
 * React's "none": an outgoing slide set to "none" would never pair, and the
 * next slide could not play its own transition.
 */
export function getSlideTransitionClasses(
  id: SlideTransitionId
): SlideTransitionClasses {
  if (id === "none") {
    return {
      [SLIDE_FORWARD_TYPE]: "vt-frame vt-none",
      [SLIDE_BACK_TYPE]: "vt-frame vt-none",
      default: "vt-frame vt-none",
    };
  }
  return {
    [SLIDE_FORWARD_TYPE]: `vt-frame vt-${id} vt-forward`,
    [SLIDE_BACK_TYPE]: `vt-frame vt-${id} vt-back`,
    default: "vt-frame vt-fade",
  };
}
