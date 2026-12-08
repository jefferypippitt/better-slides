"use client";

import { type CSSProperties, Fragment, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { MDX_EDITOR_SURFACE, MdxCodeLine, MdxHighlight } from "./mdx-code";

/** One slide in a mock MDX file: blank lines before it, then its content. */
export interface MdxDocSection {
  readonly id: string;
  /** Names the slide in the button label, e.g. "Show the Revenue slide". */
  readonly label: string;
  /** Blank lines before the slide. Not rendered, so they stay dimmed. */
  readonly lead: readonly string[];
  /** The slide itself, from its heading down. */
  readonly lines: readonly string[];
}

/** A mock MDX file: frontmatter (never rendered) and its slides. */
export interface MdxDoc {
  readonly frontmatter: readonly string[];
  readonly sections: readonly MdxDocSection[];
}

const LINE_HEIGHT = 1.45;
/** Geist Mono advances 0.6em per character. */
const MONO_ADVANCE_EM = 0.6;
/** The line-number gutter is 3.25em wide (see MdxCodeLine). */
const GUTTER_EM = 3.25;
/** Room for the line's right padding (pr-3) and the border. */
const RIGHT_SPACE_PX = 16;
/** Short files in big boxes stop growing here instead of filling the box. */
const MAX_FONT_PX = 13;

const LINE_TEXT = "font-mono text-foreground";

function countLines(doc: MdxDoc): number {
  return (
    doc.frontmatter.length +
    doc.sections.reduce(
      (count, section) => count + section.lead.length + section.lines.length,
      0
    )
  );
}

function longestLine(doc: MdxDoc): number {
  const lines = [
    ...doc.frontmatter,
    ...doc.sections.flatMap((section) => [...section.lead, ...section.lines]),
  ];
  return Math.max(...lines.map((line) => line.length));
}

/**
 * The whole file always fits its box: the type is as large as it can be
 * while every line fits the height (3cqh padding top and bottom) and the
 * longest line fits the width without wrapping, up to MAX_FONT_PX.
 */
function getEditorStyle(doc: MdxDoc): CSSProperties {
  const byHeight = `94cqh / ${countLines(doc) * LINE_HEIGHT}`;
  const byWidth = `(100cqw - ${RIGHT_SPACE_PX}px) / ${
    GUTTER_EM + longestLine(doc) * MONO_ADVANCE_EM
  }`;
  return {
    fontSize: `min(calc(${byHeight}), calc(${byWidth}), ${MAX_FONT_PX}px)`,
    lineHeight: LINE_HEIGHT,
  };
}

/** First line number of each section's lead and of its slide lines. */
function getSectionStarts(doc: MdxDoc): { lead: number; lines: number }[] {
  const starts: { lead: number; lines: number }[] = [];
  let next = doc.frontmatter.length + 1;
  for (const section of doc.sections) {
    const lead = next;
    next += section.lead.length;
    starts.push({ lead, lines: next });
    next += section.lines.length;
  }
  return starts;
}

/** Lines that are not a slide: frontmatter and blank lines between slides. */
function ContextLines({
  dimmed,
  inFrontmatter = false,
  lines,
  start,
}: {
  readonly dimmed: boolean;
  readonly inFrontmatter?: boolean;
  readonly lines: readonly string[];
  readonly start: number;
}) {
  return (
    <div className={cn(LINE_TEXT, dimmed && "opacity-30")}>
      {lines.map((line, lineIndex) => (
        <MdxCodeLine
          // biome-ignore lint/suspicious/noArrayIndexKey: static content
          key={lineIndex}
          number={start + lineIndex}
        >
          <MdxHighlight inFrontmatter={inFrontmatter} text={line || " "} />
        </MdxCodeLine>
      ))}
    </div>
  );
}

function SectionLines({
  lines,
  start,
}: {
  readonly lines: readonly string[];
  readonly start: number;
}): ReactNode {
  return lines.map((line, lineIndex) => (
    <MdxCodeLine
      // biome-ignore lint/suspicious/noArrayIndexKey: static content
      key={lineIndex}
      number={start + lineIndex}
    >
      <MdxHighlight text={line || " "} />
    </MdxCodeLine>
  ));
}

interface LandingMdxEditorProps {
  /**
   * The slide on screen. Its lines are shaded; other slides, frontmatter and
   * blank lines between slides are dimmed. Without it every line is shown
   * plainly, as in a normal editor.
   */
  readonly active?: number;
  /** Centres the lines vertically when the file is shorter than its box. */
  readonly centered?: boolean;
  readonly className?: string;
  readonly doc: MdxDoc;
  /** Makes each slide's lines a button that selects that slide. */
  readonly onSelect?: (index: number) => void;
  /** The buttons' accessible names; defaults to "Show the X slide". */
  readonly selectLabel?: (label: string) => string;
}

/**
 * The landing page's display-only MDX editor, used by the hero, Solution
 * and Workflow sections.
 */
export default function LandingMdxEditor({
  active,
  centered = false,
  className,
  doc,
  onSelect,
  selectLabel = (label) => `Show the ${label} slide`,
}: LandingMdxEditorProps) {
  const starts = getSectionStarts(doc);
  const hasActive = active !== undefined;

  return (
    <div className={cn(MDX_EDITOR_SURFACE, "[container-type:size]", className)}>
      <div
        className={cn(
          "h-full overflow-hidden py-[3cqh]",
          centered && "flex flex-col justify-center"
        )}
        style={getEditorStyle(doc)}
      >
        <ContextLines
          dimmed={hasActive}
          inFrontmatter
          lines={doc.frontmatter}
          start={1}
        />

        {doc.sections.map((section, sectionIndex) => {
          const isActive = sectionIndex === active;
          const sectionStarts = starts[sectionIndex];
          const sectionClasses = cn(
            LINE_TEXT,
            "relative block w-full text-left transition-[opacity,background-color] duration-500",
            isActive && "bg-foreground/[0.07]",
            isActive || !hasActive ? "opacity-100" : "opacity-45"
          );
          const lines = (
            <SectionLines
              lines={section.lines}
              start={sectionStarts?.lines ?? 1}
            />
          );

          return (
            <Fragment key={section.id}>
              {section.lead.length > 0 ? (
                <ContextLines
                  dimmed={hasActive}
                  lines={section.lead}
                  start={sectionStarts?.lead ?? 1}
                />
              ) : null}
              {onSelect ? (
                <button
                  aria-label={selectLabel(section.label)}
                  aria-pressed={isActive}
                  className={cn(
                    sectionClasses,
                    "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    !isActive && "hover:bg-foreground/[0.04] hover:opacity-80"
                  )}
                  onClick={() => onSelect(sectionIndex)}
                  type="button"
                >
                  {lines}
                </button>
              ) : (
                <div className={sectionClasses}>{lines}</div>
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
