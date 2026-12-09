"use client";

import {
  ArrowCounterClockwiseIcon,
  CaretLeft,
  CaretRight,
  XIcon,
} from "@phosphor-icons/react";
import {
  type CSSProperties,
  type PointerEvent,
  type Ref,
  useEffect,
  useState,
  ViewTransition,
} from "react";
import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/button";
import type { SlideTransitionClasses } from "@/lib/deck-transitions";

/** Section cards come from the markdown; the rest from Elements and Widgets. */
export type CanvasNodeKind =
  | "section"
  | "timer"
  | "emoji"
  | "counter"
  | "clock";

export interface CanvasNode {
  /** Markdown for a section card; unused by the other kinds. */
  body: string;
  /** Height in % of the canvas; undefined fits the content. */
  h?: number;
  id: string;
  kind: CanvasNodeKind;
  sectionId?: string;
  /** Width in % of the canvas. */
  w: number;
  x: number;
  y: number;
}

export interface CanvasSlide {
  id: string;
  nodes: CanvasNode[];
}

/** Which side or corner a resize drags, as in the layout editor. */
export type ResizeEdge = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";
export type NodeGesture = "move" | ResizeEdge;

const CORNERS = ["nw", "ne", "sw", "se"] as const;
const EDGES = ["n", "s", "e", "w"] as const;

/** Copied from the layout editor (components/editor/layout-canvas.tsx). */
const BOX_CONTROL_REVEAL_CLASSES =
  "pointer-events-none z-40 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 has-focus-visible:pointer-events-auto has-focus-visible:opacity-100";
const BOX_CONTROL_BACKING_CLASSES = "inline-flex bg-background";
const CORNER_CLASSES: Record<(typeof CORNERS)[number], string> = {
  nw: "-top-1.5 -left-1.5 cursor-nw-resize",
  ne: "-top-1.5 -right-1.5 cursor-ne-resize",
  sw: "-bottom-1.5 -left-1.5 cursor-sw-resize",
  se: "-right-1.5 -bottom-1.5 cursor-se-resize",
};
const EDGE_CLASSES: Record<(typeof EDGES)[number], string> = {
  n: "-top-1 right-[10%] left-[10%] h-2 cursor-n-resize",
  s: "right-[10%] -bottom-1 left-[10%] h-2 cursor-s-resize",
  e: "top-[10%] -right-1 bottom-[10%] w-2 cursor-e-resize",
  w: "top-[10%] bottom-[10%] -left-1 w-2 cursor-w-resize",
};

interface LiveEditorCanvasProps {
  readonly activeSlide: CanvasSlide | undefined;
  readonly activeSlideIndex: number;
  readonly onDeleteNode: (slideIndex: number, nodeId: string) => void;
  readonly onNextSlide: () => void;
  readonly onNodePointerDown: (
    event: PointerEvent<HTMLElement>,
    node: CanvasNode,
    gesture: NodeGesture
  ) => void;
  readonly onPreviousSlide: () => void;
  /** Puts the sandbox back as it was on load. */
  readonly onReset: () => void;
  readonly previewRef: Ref<HTMLDivElement>;
  /** Elements: the page number element, on every slide. */
  readonly showPageNumber: boolean;
  readonly slidesLength: number;
  /** View-transition classes for the slide content (getSlideTransitionClasses). */
  readonly transitionClasses: SlideTransitionClasses;
  /** Deck typography variables (getDeckTypographyStyle) for the cards. */
  readonly typographyStyle: CSSProperties;
}

const CARD_TEXT_CLASSES =
  "prose prose-neutral dark:prose-invert prose-headings:my-1 prose-li:my-0 prose-ol:my-1 prose-p:my-1 prose-ul:my-1 max-w-none prose-ol:pl-4 prose-p:whitespace-pre-wrap prose-ul:pl-4 prose-headings:font-semibold prose-headings:text-[11px] text-[10px] leading-[1.4] [font-family:var(--slide-font-body)] prose-headings:[font-family:var(--slide-font-heading)]";

const WIDGET_TAG_CLASSES =
  "font-mono text-[#067a3d] text-[10px] dark:text-[#00c45c]";
const ONE_SECOND_MS = 1000;

/** Ticks once a second while mounted. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ONE_SECOND_MS);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/** Elements → Timer: counts up from when it was added, like the presenter's. */
function TimerElement() {
  const [start] = useState(() => Date.now());
  const seconds = Math.floor((useNow() - start) / ONE_SECOND_MS);
  const minutes = Math.floor(seconds / 60);
  return (
    <p className="font-semibold text-[18px] tabular-nums [font-family:var(--slide-font-heading)]">
      {String(minutes).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}
    </p>
  );
}

/** Widgets → Counter: a real React component, as an uploaded widget would be. */
function CounterWidget() {
  const [count, setCount] = useState(0);
  return (
    <div className="flex flex-col gap-1.5">
      <p className={WIDGET_TAG_CLASSES}>{"<Counter />"}</p>
      <button
        className="w-fit border border-border bg-card px-2 py-1 text-[10px] transition-colors [font-family:var(--slide-font-body)] hover:border-foreground/40 hover:bg-foreground/5"
        onClick={() => setCount((value) => value + 1)}
        onPointerDown={(event) => event.stopPropagation()}
        type="button"
      >
        Clicked {count} {count === 1 ? "time" : "times"}
      </button>
    </div>
  );
}

/** Widgets → Clock: live state on a slide. */
function ClockWidget() {
  const time = new Date(useNow()).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });
  return (
    <div className="flex flex-col gap-1">
      <p className={WIDGET_TAG_CLASSES}>{"<Clock />"}</p>
      <p className="font-semibold text-[14px] tabular-nums [font-family:var(--slide-font-heading)]">
        {time}
      </p>
    </div>
  );
}

function NodeContent({ node }: { readonly node: CanvasNode }) {
  switch (node.kind) {
    case "timer":
      return <TimerElement />;
    case "emoji":
      return <p className="text-[28px] leading-none">🎉</p>;
    case "counter":
      return <CounterWidget />;
    case "clock":
      return <ClockWidget />;
    default:
      return (
        <div className={CARD_TEXT_CLASSES}>
          <ReactMarkdown>{node.body}</ReactMarkdown>
        </div>
      );
  }
}

function NodeCard({
  node,
  onDelete,
  onPointerDown,
}: {
  readonly node: CanvasNode;
  readonly onDelete: () => void;
  readonly onPointerDown: (
    event: PointerEvent<HTMLElement>,
    gesture: NodeGesture
  ) => void;
}) {
  const startResize = (event: PointerEvent<HTMLElement>, edge: ResizeEdge) => {
    event.stopPropagation();
    onPointerDown(event, edge);
  };

  return (
    <div
      className="group absolute cursor-grab select-none overflow-visible rounded-md hover:ring-2 hover:ring-primary/80 active:cursor-grabbing"
      data-canvas-node
      onPointerDown={(event) => onPointerDown(event, "move")}
      style={{
        left: `${node.x}%`,
        top: `${node.y}%`,
        width: `${node.w}%`,
        height: node.h === undefined ? undefined : `${node.h}%`,
      }}
    >
      <div className="relative z-10 h-full overflow-hidden rounded-md border border-border bg-background px-3 py-2">
        <NodeContent node={node} />
      </div>

      <span
        className={`${BOX_CONTROL_REVEAL_CLASSES} ${BOX_CONTROL_BACKING_CLASSES} absolute top-1 right-1 shadow-sm`}
      >
        <Button
          aria-label="Remove from slide"
          className="size-4 [&_svg]:size-2.5"
          onClick={(event) => {
            event.stopPropagation();
            onDelete();
          }}
          onPointerDown={(event) => event.stopPropagation()}
          size="icon-xs"
          title="Remove from slide"
          variant="destructive"
        >
          <XIcon />
        </Button>
      </span>

      {CORNERS.map((edge) => (
        // A 12px grab area around the 6px square you see.
        <button
          aria-label={`Resize ${edge}`}
          className={`absolute z-30 flex size-3 items-center justify-center opacity-0 transition-opacity group-hover:opacity-100 ${CORNER_CLASSES[edge]}`}
          key={edge}
          onPointerDown={(event) => startResize(event, edge)}
          type="button"
        >
          <span className="size-1.5 rounded-[1px] border-[1.5px] border-blue-500 bg-white dark:bg-neutral-700" />
        </button>
      ))}
      {EDGES.map((edge) => (
        <button
          aria-label={`Resize ${edge}`}
          className={`absolute z-30 opacity-0 ${EDGE_CLASSES[edge]}`}
          key={edge}
          onPointerDown={(event) => startResize(event, edge)}
          type="button"
        />
      ))}
    </div>
  );
}

export default function LiveEditorCanvas({
  activeSlide,
  activeSlideIndex,
  onDeleteNode,
  onNextSlide,
  onNodePointerDown,
  onPreviousSlide,
  onReset,
  previewRef,
  showPageNumber,
  slidesLength,
  transitionClasses,
  typographyStyle,
}: LiveEditorCanvasProps) {
  const nodes = activeSlide?.nodes ?? [];

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <p className="text-center font-mono font-semibold text-[12px] text-muted-foreground tracking-[0.12em]">
        live editor
      </p>
      <div className="flex min-h-0 flex-1 flex-col border border-border bg-editor-surface">
        <div
          className="relative min-h-0 flex-1 overflow-hidden bg-editor-surface"
          ref={previewRef}
          style={typographyStyle}
        >
          {/* Only the slide's content transitions; the canvas stays put. */}
          <ViewTransition
            default="none"
            key={activeSlide?.id}
            name="solution-live-slide"
            share={transitionClasses}
          >
            <div className="absolute inset-0">
              {nodes.length === 0 ? (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <p className="font-mono text-[10px] text-muted-foreground/50 tracking-[0.12em]">
                    Click a section in presentation.mdx
                  </p>
                </div>
              ) : (
                nodes.map((node) => (
                  <NodeCard
                    key={node.id}
                    node={node}
                    onDelete={() => onDeleteNode(activeSlideIndex, node.id)}
                    onPointerDown={(event, gesture) =>
                      onNodePointerDown(event, node, gesture)
                    }
                  />
                ))
              )}
            </div>
          </ViewTransition>
          {showPageNumber && (
            <p className="pointer-events-none absolute right-3 bottom-2 text-[10px] text-muted-foreground tabular-nums [font-family:var(--slide-font-body)]">
              {activeSlideIndex + 1} / {slidesLength}
            </p>
          )}
        </div>
        <div className="flex items-center justify-between border-border border-t px-2 py-1">
          <Button
            disabled={activeSlideIndex <= 0}
            onClick={onPreviousSlide}
            size="xs"
            variant="outline"
          >
            <CaretLeft data-icon="inline-start" />
            Previous
          </Button>
          <div className="flex items-center gap-1">
            <p className="font-mono text-[10px] text-muted-foreground tracking-[0.12em]">
              slide {activeSlideIndex + 1} / {slidesLength}
            </p>
            <Button
              aria-label="Reset the demo"
              className="size-5 text-muted-foreground [&_svg]:size-3"
              onClick={onReset}
              size="icon-xs"
              title="Reset the demo"
              variant="ghost"
            >
              <ArrowCounterClockwiseIcon />
            </Button>
          </div>
          <Button
            disabled={activeSlideIndex >= slidesLength - 1}
            onClick={onNextSlide}
            size="xs"
          >
            Next
            <CaretRight data-icon="inline-end" />
          </Button>
        </div>
      </div>
    </div>
  );
}
