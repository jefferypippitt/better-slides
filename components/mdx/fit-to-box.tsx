"use client";

import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

interface FitToBoxProps {
  children: ReactNode;
}

/** Tailwind's default text sizes, in rem, so they can be scaled together. */
const TEXT_SIZES_REM = {
  xs: 0.75,
  sm: 0.875,
  base: 1,
  lg: 1.125,
  xl: 1.25,
  "2xl": 1.5,
  "3xl": 1.875,
  "4xl": 2.25,
  "5xl": 3,
  "6xl": 3.75,
  "7xl": 4.5,
  "8xl": 6,
  "9xl": 8,
} as const;
/** Tailwind's default spacing step, in rem. */
const SPACING_REM = 0.25;
const MIN_FACTOR = 0.2;
const MAX_FACTOR = 6;
/** Ignore changes smaller than this, so measuring cannot loop forever. */
const FACTOR_TOLERANCE = 0.01;

/**
 * Tailwind sizes padding, gaps, widths and text from CSS variables
 * (`p-6` is `calc(var(--spacing) * 6)`, `text-sm` is `var(--text-sm)`), so
 * setting those variables scales a widget's whole layout.
 */
function scaledThemeStyle(factor: number): CSSProperties {
  const style: Record<string, string> = {
    "--spacing": `${SPACING_REM * factor}rem`,
    fontSize: `${factor}rem`,
  };
  for (const [name, rem] of Object.entries(TEXT_SIZES_REM)) {
    style[`--text-${name}`] = `${rem * factor}rem`;
  }
  return style as CSSProperties;
}

function clampFactor(factor: number): number {
  return Math.min(MAX_FACTOR, Math.max(MIN_FACTOR, factor));
}

/**
 * Sizes its content up or down, keeping its proportions, so it fills the
 * box it is placed in. Uploaded widgets are scaled by resizing their spacing
 * and text, not by magnifying them with a CSS transform: a transform would
 * turn 1px borders into thick, blurry bands on a big screen, while this
 * re-lays them out so text stays sharp and borders stay 1px.
 */
export function FitToBox({ children }: FitToBoxProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [factor, setFactor] = useState(1);

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!(outer && inner)) {
      return;
    }
    const update = () => {
      const width = inner.offsetWidth;
      const height = inner.offsetHeight;
      if (width === 0 || height === 0) {
        return;
      }
      setFactor((current) => {
        // The content is laid out at `current`; its size at 1 is about
        // size / current, since nearly everything scales with the factor.
        const next = clampFactor(
          current *
            Math.min(outer.clientWidth / width, outer.clientHeight / height)
        );
        return Math.abs(next - current) / current > FACTOR_TOLERANCE
          ? next
          : current;
      });
    };
    update();
    // Refit when the box is resized and when the widget's own content
    // changes size (for example after it shows a result, or after a refit).
    const observer = new ResizeObserver(update);
    observer.observe(outer);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      className="flex h-full w-full items-center justify-center overflow-hidden"
      ref={outerRef}
    >
      <div
        className="w-max min-w-60 max-w-160 shrink-0"
        ref={innerRef}
        style={scaledThemeStyle(factor)}
      >
        {children}
      </div>
    </div>
  );
}
