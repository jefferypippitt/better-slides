"use client";

import { createContext, type ReactNode, useContext } from "react";
import { ClientMdxRenderer } from "@/components/mdx/client-mdx-renderer";
import type { UploadedDeckWidget } from "@/components/mdx/component-registry";
import { splitClickSteps } from "@/lib/click-steps";

/**
 * Step revealed on each slide, keyed by the 1-based slide number.
 * Remembering every slide keeps the one leaving the screen on its own beat
 * while the next slide opens on the beat it was given.
 */
const ClickStepContext = createContext<Readonly<Record<number, number>>>({});

/** Hides a box until the slide has reached its click beat. */
export function ClickStepGate({
  children,
  slideNumber,
  step = 0,
}: {
  children: ReactNode;
  slideNumber: number;
  step?: number;
}) {
  const current = useContext(ClickStepContext)[slideNumber] ?? 0;
  if (step > current) {
    return null;
  }
  return children;
}

export function ClickStepProvider({
  stepBySlide,
  children,
}: {
  children: ReactNode;
  stepBySlide: Readonly<Record<number, number>>;
}) {
  return (
    <ClickStepContext.Provider value={stepBySlide}>
      {children}
    </ClickStepContext.Provider>
  );
}

interface ClickSteppedMdxProps {
  className?: string;
  /** 1-based slide this markdown belongs to. */
  slideNumber: number;
  source: string;
  typeset?: boolean;
  uploadedWidgets?: UploadedDeckWidget[];
}

/**
 * Renders every beat up front and shows them through the current step, so a
 * click does not recompile the markdown.
 */
export function ClickSteppedMdx({
  className,
  slideNumber,
  source,
  typeset = false,
  uploadedWidgets = [],
}: ClickSteppedMdxProps) {
  const stepBySlide = useContext(ClickStepContext);
  const step = stepBySlide[slideNumber] ?? 0;
  const parts = splitClickSteps(source);

  if (parts.length <= 1) {
    return (
      <ClientMdxRenderer
        className={className}
        source={parts[0] ?? ""}
        typeset={typeset}
        uploadedWidgets={uploadedWidgets}
      />
    );
  }

  const seen = new Map<string, number>();
  const beats = parts.flatMap((part, index) => {
    if (!part) {
      return [];
    }
    const copies = seen.get(part) ?? 0;
    seen.set(part, copies + 1);
    const key = copies === 0 ? part : `${part}~${copies}`;
    return [{ hidden: index > step, key, part }];
  });

  return (
    <>
      {beats.map((beat) => (
        <div hidden={beat.hidden} key={beat.key}>
          <ClientMdxRenderer
            className={className}
            source={beat.part}
            typeset={typeset}
            uploadedWidgets={uploadedWidgets}
          />
        </div>
      ))}
    </>
  );
}
