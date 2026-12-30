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
  SLIDE_MARKDOWN_LAYOUT_CLASSES,
} from "@/lib/deck-typeset";
import { cn } from "@/lib/utils";
import { MdxHighlight } from "../mdx-code";
import type { TypingPosition } from "./hero-demo-canvas";
import { HERO_SLIDES } from "./hero-demo-data";
import HeroRevenueChart from "./hero-revenue-chart";

/** The preset the hero plays: the same view transition decks use. */
export const HERO_SLIDE_TRANSITION: SlideTransitionId = "slide";

/**
 * Same frame and markdown classes as a presented markdown slide
 * (app/(app)/present/[deckId]/[page]/page.tsx), with the default deck
 * typography. The layout is shared too: SLIDE_MARKDOWN_LAYOUT_CLASSES.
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

/** The "## " or "- " a line starts with. */
const LINE_MARKER = /^(?:#+|-) /;
/** Inline Markdown: **bold**, ~~struck~~ or `code`. */
const INLINE_MARKDOWN = /(\*\*|~~|`)(.+?)\1/g;
const INLINE_TAGS = { "**": "strong", "~~": "del", "`": "code" } as const;

interface LinePiece {
  readonly kind: "lineMarker" | "inlineMarker" | "text";
  /** Where the piece starts in its line. */
  readonly start: number;
  /** The element the text becomes once its line is rendered. */
  readonly tag?: "code" | "del" | "strong";
  readonly text: string;
}

/** Splits a line of Markdown into its syntax and the words it formats. */
function getLinePieces(source: string): LinePiece[] {
  const pieces: LinePiece[] = [];
  let start = 0;
  const add = (
    kind: LinePiece["kind"],
    text: string,
    tag?: LinePiece["tag"]
  ) => {
    if (text) {
      pieces.push({ kind, start, tag, text });
      start += text.length;
    }
  };

  add("lineMarker", LINE_MARKER.exec(source)?.[0] ?? "");
  const markerLength = start;
  const body = source.slice(markerLength);
  for (const match of body.matchAll(INLINE_MARKDOWN)) {
    const [, marker, text] = match;
    add("text", body.slice(start - markerLength, match.index));
    add("inlineMarker", marker);
    add("text", text, INLINE_TAGS[marker as keyof typeof INLINE_TAGS]);
    add("inlineMarker", marker);
  }
  add("text", body.slice(start - markerLength));
  return pieces;
}

/**
 * The typing cursor. Sized from the slide, not the text, so it is the same on
 * a heading as on a bullet, and takes no space, so words do not move.
 */
function Caret({ blinking }: { readonly blinking: boolean }) {
  return (
    <span aria-hidden="true" className="relative">
      <span
        className={cn(
          "absolute top-1/2 left-[0.1cqw] h-[3.2cqw] w-[0.28cqw] min-w-px -translate-y-1/2 bg-foreground",
          blinking && "motion-safe:animate-caret-blink"
        )}
      />
    </span>
  );
}

interface TypedLineProps {
  /** The line's index on its slide. */
  readonly index: number;
  readonly position: TypingPosition;
  readonly source: string;
}

/** How much of a line is typed, and whether the cursor is on it. */
function getLineProgress({ index, position, source }: TypedLineProps) {
  const isFinished = index < position.line;
  const isCurrent = index === position.line;
  const currentChars = isCurrent ? position.chars : 0;
  return {
    chars: isFinished ? source.length : currentChars,
    // The heading arrives typed, so no cursor rides in on the transition.
    hasCaret: isCurrent && index > 0,
    isBlinking: currentChars === 0 || currentChars === source.length,
    isFinished,
  };
}

/**
 * One line of the slide, typed as Markdown in the slide's own typography.
 * Finishing it renders it: its marker, which hangs in the margin, fades away,
 * and inline syntax closes up around the words it formats. Words not typed
 * yet hold their place, unseen.
 */
function TypedLine(props: TypedLineProps) {
  const { chars, hasCaret, isBlinking, isFinished } = getLineProgress(props);

  return getLinePieces(props.source).map(({ kind, start, tag, text }) => {
    const end = start + text.length;
    const typed = text.slice(0, Math.max(0, chars - start));
    const isCaretHere =
      hasCaret && chars <= end && (chars > start || start === 0);
    const content = (
      <>
        {kind === "lineMarker" ? <MdxHighlight text={typed} /> : typed}
        {isCaretHere ? <Caret blinking={isBlinking} /> : null}
        <span className="opacity-0">{text.slice(typed.length)}</span>
      </>
    );

    if (kind === "text") {
      const Tag = isFinished && tag ? tag : "span";
      return <Tag key={start}>{content}</Tag>;
    }
    return (
      <span
        aria-hidden="true"
        className={cn(
          "motion-reduce:transition-none",
          kind === "lineMarker"
            ? "absolute -translate-x-full whitespace-pre font-mono transition-opacity duration-300"
            : "text-muted-foreground transition-[font-size,opacity] duration-200",
          isFinished && "opacity-0",
          isFinished && kind === "inlineMarker" && "text-[0px]"
        )}
        key={start}
      >
        {content}
      </span>
    );
  });
}

/** A component's tag, typed as code; it fades as the component replaces it. */
function TypedComponent(props: TypedLineProps) {
  const { chars, hasCaret, isBlinking, isFinished } = getLineProgress(props);
  return (
    <div className="not-typeset relative mt-(--typeset-flow) h-[31cqw] w-full">
      {isFinished ? (
        <div className="fade-in-0 h-full fill-mode-backwards motion-safe:animate-in motion-safe:delay-150 motion-safe:duration-300">
          <HeroRevenueChart />
        </div>
      ) : null}
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-0 left-0 whitespace-pre font-mono text-[0.9em] transition-opacity duration-150 motion-reduce:transition-none",
          isFinished && "pointer-events-none opacity-0"
        )}
      >
        <MdxHighlight text={props.source.slice(0, chars)} />
        {hasCaret ? <Caret blinking={isBlinking} /> : null}
      </span>
    </div>
  );
}

function TypedListItem(props: TypedLineProps) {
  const isFinished = props.index < props.position.line;
  return (
    <li
      className={cn(
        "relative marker:transition-colors marker:duration-300",
        !isFinished && "marker:text-transparent"
      )}
    >
      <TypedLine {...props} />
    </li>
  );
}

interface SlideBlock {
  readonly firstLine: number;
  readonly lines: string[];
}

/** One block per line, except that neighbouring list items share a list. */
function getSlideBlocks(lines: readonly string[]): SlideBlock[] {
  const blocks: SlideBlock[] = [];
  for (const [index, line] of lines.entries()) {
    const previous = blocks.at(-1);
    if (line.startsWith("- ") && previous?.lines[0]?.startsWith("- ")) {
      previous.lines.push(line);
    } else {
      blocks.push({ firstLine: index, lines: [line] });
    }
  }
  return blocks;
}

interface TypedBlockProps {
  readonly block: SlideBlock;
  readonly position: TypingPosition;
}

/** The element a block of Markdown renders to in a presented slide. */
function TypedBlock({ block, position }: TypedBlockProps) {
  const { firstLine, lines } = block;
  const [source = ""] = lines;
  const line = (
    <TypedLine index={firstLine} position={position} source={source} />
  );

  if (source.startsWith("## ")) {
    return <h2 className="relative">{line}</h2>;
  }
  if (source.startsWith("- ")) {
    return (
      <ul>
        {lines.map((item, itemIndex) => (
          <TypedListItem
            index={firstLine + itemIndex}
            key={item}
            position={position}
            source={item}
          />
        ))}
      </ul>
    );
  }
  if (source.startsWith("<")) {
    return (
      <TypedComponent index={firstLine} position={position} source={source} />
    );
  }
  return <p className="relative">{line}</p>;
}

interface HeroPresentationProps {
  readonly position: TypingPosition;
  /** View transition names must be unique on the page (desktop + mobile). */
  readonly transitionName: string;
}

/**
 * The slide being written. Slide changes run through `<ViewTransition>` with
 * a deck transition preset, as in the presenter.
 */
export default function HeroPresentation({
  position,
  transitionName,
}: HeroPresentationProps) {
  const slide = HERO_SLIDES[position.slide] ?? HERO_SLIDES[0];

  return (
    <div
      className={`${SLIDE_FRAME_CLASSES} h-full w-full`}
      style={SLIDE_FRAME_STYLE}
    >
      {/* Only the content transitions; the frame stays put. */}
      <ViewTransition
        default="none"
        key={slide.id}
        name={transitionName}
        share={TRANSITION_CLASSES}
      >
        <div className={`${SLIDE_MARKDOWN_LAYOUT_CLASSES} overflow-hidden`}>
          <div className={`${SLIDE_MARKDOWN_CLASSES} w-full`}>
            {getSlideBlocks(slide.lines).map((block) => (
              <TypedBlock
                block={block}
                key={block.firstLine}
                position={position}
              />
            ))}
          </div>
        </div>
      </ViewTransition>
    </div>
  );
}
