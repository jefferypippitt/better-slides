"use client";

import { XIcon } from "@phosphor-icons/react";
import Image from "next/image";
import type { MDXRemoteSerializeResult } from "next-mdx-remote";
import { MDXRemote } from "next-mdx-remote";
import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  TweetPreview,
  YoutubePreview,
} from "@/components/editor/embed-previews";
import {
  type GridSize,
  type GridViewMode,
  LayoutToolbar,
} from "@/components/editor/layout-toolbar";
import { TextColorDialog } from "@/components/editor/text-color-control";
import {
  getMdxComponentByName,
  resolveMdxComponents,
  type UploadedDeckWidget,
} from "@/components/mdx/component-registry";
import { FitToBox } from "@/components/mdx/fit-to-box";
import { CanvasImage } from "@/components/slides/canvas-image";
import { ShaderBackground } from "@/components/slides/shader-background";
import { Button } from "@/components/ui/button";
import { joinClickSteps } from "@/lib/click-steps";
import {
  CORNER_RADIUS_CLASSES,
  type CornerRadius,
  DEFAULT_CORNER_RADIUS,
} from "@/lib/corner-radius";
import type { ShaderSettings, SlideShaderId } from "@/lib/deck-shaders";
import {
  DEFAULT_DECK_TYPOGRAPHY,
  type DeckTypography,
  getDeckTypographyStyle,
  SLIDE_MARKDOWN_BODY_CLASSES,
  SLIDE_SECTION_HEADING_CLASSES,
  SLIDE_TEXT_STYLE_CLASSES,
} from "@/lib/deck-typeset";
import type { CanvasBox as DeckCanvasBox } from "@/lib/decks";
import {
  createMarkdownImageBox,
  findMarkdownImages,
  getImageBoxUrls,
  removeMarkdownImages,
} from "@/lib/image-boxes";
import { serializeSlideMdx } from "@/lib/mdx-options";
import { parseMarkdownSections } from "@/lib/sections";
import { SHAPE_CLIP_PATHS } from "@/lib/shapes";
import {
  createWidgetBox,
  findWidgetTagNames,
  getWidgetBoxNames,
  removeWidgetTags,
  WIDGET_BOX_SIZE,
  WIDGET_DRAG_TYPE,
} from "@/lib/widget-boxes";

/** How far each extra widget added at once is offset, in % of the slide. */
const WIDGET_STAGGER = 4;
/** Size of a box made for a section's markdown image, in % of the slide. */
const MARKDOWN_IMAGE_BOX_SIZE = { w: 40, h: 50 } as const;
/** A whole markdown heading line; section cards show it as the title. */
const HEADING_LINE_RE = /^#+.*$/gm;

export type { CanvasBox } from "@/lib/decks";

interface LayoutCanvasProps {
  initialLayout?: DeckCanvasBox[];
  mdx: string;
  onLayoutChange?: (layout: DeckCanvasBox[]) => void;
  qrPath?: string;
  /** The slide's animated background, drawn under everything on the canvas. */
  shader?: SlideShaderId;
  /** The shader's playground settings: speed, scale, opacity and hue. */
  shaderSettings?: ShaderSettings;
  showSectionsSidebar?: boolean;
  /** Shown at the right end of the toolbar, clear of the theme button. */
  toolbarEnd?: ReactNode;
  /** Deck fonts per role; the canvas previews them like the presented slide. */
  typography?: DeckTypography;
  uploadedWidgets?: UploadedDeckWidget[];
}

type ResizeEdge = "e" | "s" | "se" | "sw" | "ne" | "nw" | "w" | "n";
type CanvasTextStyle = NonNullable<DeckCanvasBox["textStyle"]>;
interface DragAlignmentState {
  active: boolean;
  xCentered: boolean;
  yCentered: boolean;
}
const CANVAS_TEXT_STYLE_ORDER: CanvasTextStyle[] = [
  "title",
  "subtitle",
  "body",
];
const SNAP_THRESHOLD = 1.25;
const CENTER_SNAP_THRESHOLD = 1.1;
const MIN_BOX_WIDTH = 15;
const MIN_BOX_HEIGHT = 10;
/**
 * A box's controls show while it is hovered or one of them has keyboard
 * focus, above the resize handles (z-30).
 */
const BOX_CONTROL_REVEAL_CLASSES =
  "pointer-events-none z-40 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 has-focus-visible:pointer-events-auto has-focus-visible:opacity-100";
/** Solid backing, so translucent button fills don't show the slide through. */
const BOX_CONTROL_BACKING_CLASSES = "inline-flex bg-background";
/** Room (in % of slide height) the floating text style button needs above. */
const FLOATING_CONTROL_CLEARANCE = 8;

/**
 * The text style button floats above the box, or below it when the box is at
 * the top of the slide. The padding bridges the gap so the pointer can move
 * from the box to the button without losing hover.
 */
function getFloatingControlPosition(boxY: number): string {
  return boxY >= FLOATING_CONTROL_CLEARANCE
    ? "bottom-full pb-1.5"
    : "top-full pt-1.5";
}
const HEADING_PREFIX_RE = /^#{1,6}\s+/;
const BULLET_LINE_RE = /^[-*+]\s+(.+)$/;
const NUMBERED_LINE_RE = /^\d+\.\s+(.+)$/;

function stripSectionHeading(content: string): string {
  const lines = content.split("\n");
  const first = lines[0]?.trimStart() ?? "";
  if (HEADING_PREFIX_RE.test(first)) {
    return lines.slice(1).join("\n").trim();
  }
  return content.trim();
}

function areLayoutsEqual(a: DeckCanvasBox[], b: DeckCanvasBox[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (const [index, boxA] of a.entries()) {
    const boxB = b[index];
    if (!boxB) {
      return false;
    }
    if (
      boxA.id !== boxB.id ||
      boxA.kind !== boxB.kind ||
      boxA.sectionId !== boxB.sectionId ||
      boxA.componentName !== boxB.componentName ||
      boxA.x !== boxB.x ||
      boxA.y !== boxB.y ||
      boxA.w !== boxB.w ||
      boxA.h !== boxB.h ||
      boxA.textStyle !== boxB.textStyle ||
      boxA.cornerRadius !== boxB.cornerRadius ||
      boxA.textColor !== boxB.textColor
    ) {
      return false;
    }
  }
  return true;
}

export function LayoutCanvas({
  mdx,
  initialLayout,
  qrPath,
  onLayoutChange,
  uploadedWidgets = [],
  shader = "none",
  shaderSettings,
  showSectionsSidebar = true,
  toolbarEnd,
  typography = DEFAULT_DECK_TYPOGRAPHY,
}: LayoutCanvasProps) {
  const components = useMemo(
    () => resolveMdxComponents(mdx, uploadedWidgets, { typeset: true }),
    [mdx, uploadedWidgets]
  );
  const sections = useMemo(() => parseMarkdownSections(mdx), [mdx]);
  const [boxes, setBoxes] = useState<DeckCanvasBox[]>(initialLayout ?? []);
  // Widgets this slide shows in their own boxes, as a stable key so section
  // bodies are only re-serialized when one is added or removed.
  const widgetBoxNamesKey = getWidgetBoxNames(boxes).join(",");
  // The same for markdown images shown in boxes of their own. URLs can hold
  // commas but never spaces, so they are joined with a space.
  const imageBoxUrlsKey = getImageBoxUrls(boxes).join(" ");
  const [serializedSectionBodies, setSerializedSectionBodies] = useState<
    Record<string, MDXRemoteSerializeResult>
  >({});
  const [dragOverCanvas, setDragOverCanvas] = useState(false);
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);
  const [_historyVersion, setHistoryVersion] = useState(0);
  const [gridViewMode, setGridViewMode] = useState<GridViewMode>("off");
  const [gridSize, setGridSize] = useState<GridSize>(10);
  const [centerGuidesEnabled, setCenterGuidesEnabled] = useState(false);
  const [dragAlignment, setDragAlignment] = useState<DragAlignmentState>({
    active: false,
    xCentered: false,
    yCentered: false,
  });
  const [colorDialogBoxId, setColorDialogBoxId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const boxesRef = useRef<DeckCanvasBox[]>(initialLayout ?? []);
  const historyRef = useRef<DeckCanvasBox[][]>([]);
  const historyIndexRef = useRef(0);
  const selectedImageBox = boxes.find(
    (box) => box.id === selectedBoxId && box.kind === "image"
  );
  const colorDialogBox = boxes.find(
    (box) => box.id === colorDialogBoxId && box.kind === "text"
  );

  const qrImageUrl = useMemo(() => {
    if (!qrPath) {
      return null;
    }
    return qrPath;
  }, [qrPath]);

  function cloneLayout(layout: DeckCanvasBox[]): DeckCanvasBox[] {
    return layout.map((box) => ({ ...box }));
  }

  function clampValue(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }

  // Snaps to the grid even while it is hidden; the Grid toggle only shows it.
  function snapValueToGrid(value: number): number {
    const snapped = Math.round(value / gridSize) * gridSize;
    return Math.abs(snapped - value) <= SNAP_THRESHOLD ? snapped : value;
  }

  function snapMoveAxis(start: number, size: number): number {
    const center = start + size / 2;
    if (centerGuidesEnabled && Math.abs(center - 50) <= CENTER_SNAP_THRESHOLD) {
      return clampValue(50 - size / 2, 0, 100 - size);
    }
    const end = start + size;
    const snappedStart = snapValueToGrid(start);
    const snappedEnd = snapValueToGrid(end);
    const snapStartDelta = Math.abs(snappedStart - start);
    const snapEndDelta = Math.abs(snappedEnd - end);
    if (snapStartDelta <= SNAP_THRESHOLD || snapEndDelta <= SNAP_THRESHOLD) {
      const nextStart =
        snapStartDelta <= snapEndDelta ? snappedStart : snappedEnd - size;
      return clampValue(nextStart, 0, 100 - size);
    }
    return clampValue(start, 0, 100 - size);
  }

  function pushHistory(next: DeckCanvasBox[]) {
    const snapshot = cloneLayout(next);
    const base = historyRef.current.slice(0, historyIndexRef.current + 1);
    base.push(snapshot);
    historyRef.current = base;
    historyIndexRef.current = base.length - 1;
    setHistoryVersion((v) => v + 1);
  }

  function applyNextLayout(
    next: DeckCanvasBox[],
    options?: { trackHistory?: boolean }
  ) {
    const snapshot = cloneLayout(next);
    setBoxes(snapshot);
    if (options?.trackHistory ?? true) {
      pushHistory(snapshot);
    }
    onLayoutChange?.(snapshot);
  }

  useEffect(() => {
    boxesRef.current = boxes;
  }, [boxes]);

  useEffect(() => {
    const nextLayout = initialLayout ?? [];
    if (areLayoutsEqual(nextLayout, boxesRef.current)) {
      return;
    }
    const snapshot = nextLayout.map((box) => ({ ...box }));
    setBoxes(snapshot);
    historyRef.current = [snapshot.map((box) => ({ ...box }))];
    historyIndexRef.current = 0;
    setHistoryVersion((v) => v + 1);
  }, [initialLayout]);

  useEffect(() => {
    let cancelled = false;
    const widgetBoxNames = widgetBoxNamesKey
      ? widgetBoxNamesKey.split(",")
      : [];
    const imageBoxUrls = imageBoxUrlsKey ? imageBoxUrlsKey.split(" ") : [];
    async function serializeSectionBodies() {
      const entries = await Promise.all(
        sections.map(async (section) => {
          // A widget or image with its own box is drawn there, not in the
          // text too.
          const body = joinClickSteps(
            removeMarkdownImages(
              removeWidgetTags(
                stripSectionHeading(section.content),
                widgetBoxNames
              ),
              imageBoxUrls
            )
          );
          if (!body) {
            return null;
          }
          try {
            const serialized = await serializeSlideMdx(body);
            return [section.id, serialized] as const;
          } catch {
            return null;
          }
        })
      );
      if (cancelled) {
        return;
      }
      const next: Record<string, MDXRemoteSerializeResult> = {};
      for (const entry of entries) {
        if (!entry) {
          continue;
        }
        const [id, serialized] = entry;
        next[id] = serialized;
      }
      setSerializedSectionBodies(next);
    }
    serializeSectionBodies();
    return () => {
      cancelled = true;
    };
  }, [sections, widgetBoxNamesKey, imageBoxUrlsKey]);

  useEffect(() => {
    if (!selectedBoxId) {
      return;
    }
    const stillExists = boxes.some((box) => box.id === selectedBoxId);
    if (!stillExists) {
      setSelectedBoxId(null);
    }
  }, [boxes, selectedBoxId]);

  function commit(next: DeckCanvasBox[], options?: { trackHistory?: boolean }) {
    applyNextLayout(next, options);
  }

  function canUndo(): boolean {
    return historyIndexRef.current > 0;
  }

  function canBringForward(): boolean {
    if (!selectedBoxId) {
      return false;
    }
    const index = boxesRef.current.findIndex((box) => box.id === selectedBoxId);
    return index >= 0 && index < boxesRef.current.length - 1;
  }

  function canSendBackward(): boolean {
    if (!selectedBoxId) {
      return false;
    }
    const index = boxesRef.current.findIndex((box) => box.id === selectedBoxId);
    return index > 0;
  }

  function undo() {
    if (!canUndo()) {
      return;
    }
    historyIndexRef.current -= 1;
    const prev = cloneLayout(historyRef.current[historyIndexRef.current] ?? []);
    setBoxes(prev);
    boxesRef.current = prev;
    onLayoutChange?.(prev);
    setHistoryVersion((v) => v + 1);
  }

  function bringForward() {
    if (!selectedBoxId) {
      return;
    }
    const current = cloneLayout(boxesRef.current);
    const index = current.findIndex((box) => box.id === selectedBoxId);
    if (index < 0 || index >= current.length - 1) {
      return;
    }
    const next = [...current];
    const selected = next[index];
    const after = next[index + 1];
    next[index] = after;
    next[index + 1] = selected;
    applyNextLayout(next);
  }

  function sendBackward() {
    if (!selectedBoxId) {
      return;
    }
    const current = cloneLayout(boxesRef.current);
    const index = current.findIndex((box) => box.id === selectedBoxId);
    if (index <= 0) {
      return;
    }
    const next = [...current];
    const selected = next[index];
    const before = next[index - 1];
    next[index] = before;
    next[index - 1] = selected;
    applyNextLayout(next);
  }

  function resetLayout() {
    commit([]);
    setSelectedBoxId(null);
  }

  function nextTextStyle(current: CanvasTextStyle): CanvasTextStyle {
    const currentIndex = CANVAS_TEXT_STYLE_ORDER.indexOf(current);
    const nextIndex = (currentIndex + 1) % CANVAS_TEXT_STYLE_ORDER.length;
    return CANVAS_TEXT_STYLE_ORDER[nextIndex] ?? "body";
  }

  function getTextStyleClasses(textStyle: CanvasTextStyle): string {
    return SLIDE_TEXT_STYLE_CLASSES[textStyle];
  }

  function getTextStyleLabel(textStyle: CanvasTextStyle): string {
    if (textStyle === "title") {
      return "Title";
    }
    if (textStyle === "subtitle") {
      return "Subtitle";
    }
    return "Body";
  }

  function parseBodyContent(content: string): {
    paragraphs: string[];
    listItems: string[];
  } {
    const raw = joinClickSteps(
      removeMarkdownImages(
        removeWidgetTags(
          stripSectionHeading(content),
          getWidgetBoxNames(boxes)
        ),
        getImageBoxUrls(boxes)
      )
    );
    const lines = raw
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && line !== "---");
    const listItems = lines
      .map((line) => {
        const listMatch =
          line.match(BULLET_LINE_RE) ?? line.match(NUMBERED_LINE_RE);
        return listMatch?.[1]?.trim();
      })
      .filter((item): item is string => Boolean(item));
    const hasOnlyListLines =
      lines.length > 0 && listItems.length === lines.length;
    if (hasOnlyListLines) {
      return { paragraphs: [], listItems };
    }
    return { paragraphs: raw ? [raw] : [], listItems: [] };
  }

  function createBox(
    sectionId: string,
    x: number,
    y: number,
    w: number,
    h: number
  ): DeckCanvasBox {
    return {
      id: `box-${Date.now()}`,
      kind: "section",
      sectionId,
      x,
      y,
      w,
      h,
      textStyle: "body",
    };
  }

  /** A widget box of its own at (x, y), kept inside the slide. */
  function createWidgetBoxAt(
    componentName: string,
    sectionId: string | undefined,
    x: number,
    y: number,
    suffix = ""
  ): DeckCanvasBox {
    return createWidgetBox(
      `widget-${Date.now()}${suffix}`,
      sectionId,
      componentName,
      {
        x: Math.max(0, Math.min(100 - WIDGET_BOX_SIZE.w, x)),
        y: Math.max(0, Math.min(100 - WIDGET_BOX_SIZE.h, y)),
        ...WIDGET_BOX_SIZE,
      }
    );
  }

  /**
   * Adds a section box, plus a box of its own for each uploaded widget and
   * markdown image the section uses that the slide does not show yet. Those
   * then move and resize apart from the text, which leaves them out (see
   * removeWidgetTags and removeMarkdownImages).
   */
  function addSectionWithWidgets(sectionBox: DeckCanvasBox) {
    const prev = boxesRef.current;
    const section = sections.find((s) => s.id === sectionBox.sectionId);
    const onSlide = new Set(getWidgetBoxNames(prev));
    const inline = section
      ? findWidgetTagNames(
          section.content,
          uploadedWidgets.map((widget) => widget.componentName)
        ).filter((name) => !onSlide.has(name))
      : [];
    const widgetBoxes = inline.map((name, index) =>
      createWidgetBoxAt(
        name,
        sectionBox.sectionId,
        sectionBox.x + sectionBox.w + 2 + index * WIDGET_STAGGER,
        sectionBox.y + index * WIDGET_STAGGER,
        `-${index}`
      )
    );
    const imagesOnSlide = new Set(getImageBoxUrls(prev));
    const images =
      section && sectionBox.sectionId
        ? findMarkdownImages(section.content).filter(
            (image) => !imagesOnSlide.has(image.url)
          )
        : [];
    const imageBoxes = images.map((image, index) => {
      const offset = (widgetBoxes.length + index) * WIDGET_STAGGER;
      return createMarkdownImageBox(
        `image-${Date.now()}-${index}`,
        sectionBox.sectionId ?? "",
        image,
        {
          x: Math.max(
            0,
            Math.min(
              100 - MARKDOWN_IMAGE_BOX_SIZE.w,
              sectionBox.x + sectionBox.w + 2 + offset
            )
          ),
          y: Math.max(
            0,
            Math.min(100 - MARKDOWN_IMAGE_BOX_SIZE.h, sectionBox.y + offset)
          ),
          ...MARKDOWN_IMAGE_BOX_SIZE,
        }
      );
    });
    applyNextLayout([...prev, sectionBox, ...widgetBoxes, ...imageBoxes]);
  }

  function insertSection(sectionId: string) {
    const stagger = boxesRef.current.length * 3;
    addSectionWithWidgets(
      createBox(
        sectionId,
        Math.min(5 + stagger, 50),
        Math.min(5 + stagger, 50),
        40,
        36
      )
    );
  }

  /** Adds an uploaded widget to the slide as a box of its own. */
  function insertWidget(componentName: string, x?: number, y?: number) {
    const stagger = boxesRef.current.length * 3;
    applyNextLayout([
      ...boxesRef.current,
      createWidgetBoxAt(
        componentName,
        undefined,
        x ?? 30 + stagger,
        y ?? 25 + stagger
      ),
    ]);
  }

  function removeBox(id: string) {
    const next = boxesRef.current.filter((box) => box.id !== id);
    applyNextLayout(next);
    setSelectedBoxId((current) => (current === id ? null : current));
  }

  function cycleBoxTextStyle(boxId: string) {
    const next = boxesRef.current.map((box) => {
      if (box.id !== boxId) {
        return box;
      }
      const fallback: CanvasTextStyle =
        box.kind === "text" ? "subtitle" : "body";
      const currentStyle: CanvasTextStyle = box.textStyle ?? fallback;
      return { ...box, textStyle: nextTextStyle(currentStyle) };
    });
    applyNextLayout(next);
  }

  function setBoxCornerRadius(boxId: string, cornerRadius: CornerRadius) {
    const next = boxesRef.current.map((box) =>
      box.id === boxId ? { ...box, cornerRadius } : box
    );
    applyNextLayout(next);
  }

  function setBoxTextColor(boxId: string, textColor: string | undefined) {
    const current = boxesRef.current.find((box) => box.id === boxId);
    if (!current || current.textColor === textColor) {
      return;
    }
    const next = boxesRef.current.map((box) =>
      box.id === boxId ? { ...box, textColor } : box
    );
    applyNextLayout(next);
  }

  function getCornerResizeClass(edge: ResizeEdge): string {
    if (edge === "nw") {
      return "-top-1.5 -left-1.5 cursor-nw-resize";
    }
    if (edge === "ne") {
      return "-top-1.5 -right-1.5 cursor-ne-resize";
    }
    if (edge === "sw") {
      return "-bottom-1.5 -left-1.5 cursor-sw-resize";
    }
    return "-right-1.5 -bottom-1.5 cursor-se-resize";
  }

  function getEdgeResizeClass(edge: ResizeEdge): string {
    if (edge === "n") {
      return "-top-1 right-[10%] left-[10%] h-2 cursor-n-resize";
    }
    if (edge === "s") {
      return "right-[10%] -bottom-1 left-[10%] h-2 cursor-s-resize";
    }
    if (edge === "e") {
      return "top-[10%] -right-1 bottom-[10%] w-2 cursor-e-resize";
    }
    return "top-[10%] bottom-[10%] -left-1 w-2 cursor-w-resize";
  }

  // ── Move existing box ──────────────────────────────────────────────────────
  function startMove(e: React.MouseEvent<HTMLElement>, boxId: string) {
    if ((e.target as HTMLElement).closest("[data-nodrag]")) {
      return;
    }
    e.preventDefault();
    setSelectedBoxId(boxId);

    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const rect = canvas.getBoundingClientRect();

    const box = boxes.find((b) => b.id === boxId);
    if (!box) {
      return;
    }

    const origX = box.x;
    const origY = box.y;
    const boxWidth = box.w;
    const boxHeight = box.h;
    const sx = e.clientX;
    const sy = e.clientY;
    setDragAlignment({ active: true, xCentered: false, yCentered: false });

    function onMove(ev: MouseEvent) {
      const dx = ((ev.clientX - sx) / rect.width) * 100;
      const dy = ((ev.clientY - sy) / rect.height) * 100;
      const nextX = snapMoveAxis(origX + dx, boxWidth);
      const nextY = snapMoveAxis(origY + dy, boxHeight);
      const centerX = nextX + boxWidth / 2;
      const centerY = nextY + boxHeight / 2;
      setDragAlignment({
        active: true,
        xCentered: Math.abs(centerX - 50) <= CENTER_SNAP_THRESHOLD,
        yCentered: Math.abs(centerY - 50) <= CENTER_SNAP_THRESHOLD,
      });
      setBoxes((cur) => {
        const next = cur.map((b) =>
          b.id === boxId ? { ...b, x: nextX, y: nextY } : b
        );
        boxesRef.current = next;
        return next;
      });
    }

    function onUp() {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      const current = cloneLayout(boxesRef.current);
      pushHistory(current);
      onLayoutChange?.(current);
      setDragAlignment({ active: false, xCentered: false, yCentered: false });
    }

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  function resizeBoxFromDrag(
    box: DeckCanvasBox,
    targetId: string,
    edge: ResizeEdge,
    ox: number,
    oy: number,
    ow: number,
    oh: number,
    dx: number,
    dy: number
  ): DeckCanvasBox {
    if (box.id !== targetId) {
      return box;
    }
    let x = ox;
    let y = oy;
    let w = ow;
    let h = oh;

    if (edge.includes("e")) {
      w = Math.max(MIN_BOX_WIDTH, Math.min(100 - ox, ow + dx));
    }
    if (edge.includes("s")) {
      h = Math.max(MIN_BOX_HEIGHT, Math.min(100 - oy, oh + dy));
    }
    if (edge.includes("w")) {
      const nw = Math.max(MIN_BOX_WIDTH, ow - dx);
      x = ox + ow - nw;
      w = nw;
    }
    if (edge.includes("n")) {
      const nh = Math.max(MIN_BOX_HEIGHT, oh - dy);
      y = oy + oh - nh;
      h = nh;
    }

    let left = x;
    let top = y;
    let right = x + w;
    let bottom = y + h;

    if (edge.includes("e")) {
      right = clampValue(snapValueToGrid(right), left + MIN_BOX_WIDTH, 100);
    }
    if (edge.includes("s")) {
      bottom = clampValue(snapValueToGrid(bottom), top + MIN_BOX_HEIGHT, 100);
    }
    if (edge.includes("w")) {
      left = clampValue(snapValueToGrid(left), 0, right - MIN_BOX_WIDTH);
    }
    if (edge.includes("n")) {
      top = clampValue(snapValueToGrid(top), 0, bottom - MIN_BOX_HEIGHT);
    }

    x = left;
    y = top;
    w = right - left;
    h = bottom - top;
    return { ...box, x, y, w, h };
  }

  // ── Resize box ────────────────────────────────────────────────────────────
  function startResize(e: React.MouseEvent, boxId: string, edge: ResizeEdge) {
    e.preventDefault();
    e.stopPropagation();

    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const rect = canvas.getBoundingClientRect();

    const box = boxes.find((b) => b.id === boxId);
    if (!box) {
      return;
    }

    const { x: ox, y: oy, w: ow, h: oh } = box;
    const sx = e.clientX;
    const sy = e.clientY;

    function onMove(ev: MouseEvent) {
      const dx = ((ev.clientX - sx) / rect.width) * 100;
      const dy = ((ev.clientY - sy) / rect.height) * 100;

      setBoxes((cur) => {
        const next = cur.map((b) =>
          resizeBoxFromDrag(b, boxId, edge, ox, oy, ow, oh, dx, dy)
        );
        boxesRef.current = next;
        return next;
      });
    }

    function onUp() {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      const current = cloneLayout(boxesRef.current);
      pushHistory(current);
      onLayoutChange?.(current);
    }

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  // ── Drag from sidebar ────────────────────────────────────────────────────
  function handleSidebarDragStart(
    e: React.DragEvent<HTMLElement>,
    sectionId: string
  ) {
    e.dataTransfer.setData("text/plain", sectionId);
    e.dataTransfer.effectAllowed = "copy";
  }

  function handleCanvasDragOver(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setDragOverCanvas(true);
  }

  function handleCanvasDragLeave(e: React.DragEvent<HTMLDivElement>) {
    if (!canvasRef.current?.contains(e.relatedTarget as Node)) {
      setDragOverCanvas(false);
    }
  }

  function handleCanvasDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOverCanvas(false);

    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const dropX = ((e.clientX - rect.left) / rect.width) * 100;
    const dropY = ((e.clientY - rect.top) / rect.height) * 100;

    const widgetName = e.dataTransfer.getData(WIDGET_DRAG_TYPE);
    if (widgetName) {
      insertWidget(
        widgetName,
        dropX - WIDGET_BOX_SIZE.w / 2,
        dropY - WIDGET_BOX_SIZE.h / 2
      );
      return;
    }

    const sectionId = e.dataTransfer.getData("text/plain");
    if (!sectionId) {
      return;
    }
    addSectionWithWidgets(
      createBox(
        sectionId,
        Math.max(0, Math.min(60, dropX - 20)),
        Math.max(0, Math.min(64, dropY - 18)),
        40,
        36
      )
    );
  }

  const noSections = sections.length === 0;

  return (
    <div className="flex h-full min-h-0 overflow-hidden">
      {/* ── Sections sidebar ─────────────────────────────────────────────── */}
      {showSectionsSidebar && (
        <aside className="flex w-64 shrink-0 flex-col border-r bg-background">
          <div className="flex h-9 shrink-0 items-center justify-center border-b px-3">
            <p className="font-medium text-[0.8rem] text-muted-foreground">
              Sections
            </p>
          </div>

          <div className="no-scrollbar flex flex-col gap-1.5 overflow-y-auto p-3">
            {noSections && (
              <p className="px-1 text-[11px] text-muted-foreground">
                Write <strong># to ####</strong> headings in your markdown to
                see sections here.
              </p>
            )}
            {sections.map((section) => (
              <button
                className="cursor-grab select-none rounded-md border border-border bg-card p-2.5 text-left transition-colors hover:border-primary/40 hover:bg-accent/40 focus-visible:border-primary/40 focus-visible:bg-accent/40 active:cursor-grabbing active:opacity-70"
                draggable
                key={section.id}
                onClick={() => insertSection(section.id)}
                onDragStart={(e) => handleSidebarDragStart(e, section.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    insertSection(section.id);
                  }
                }}
                type="button"
              >
                <p className="mb-1 truncate font-semibold text-xs">
                  {section.heading}
                </p>
                <p className="line-clamp-2 text-[9px] text-muted-foreground leading-relaxed">
                  {joinClickSteps(section.content.replace(HEADING_LINE_RE, ""))
                    .trim()
                    .slice(0, 100)}
                </p>
              </button>
            ))}
          </div>
        </aside>
      )}

      {/* ── Canvas (16:9 preview, 1-to-1 with presentation) ─────────── */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <LayoutToolbar
          canBringForward={canBringForward()}
          canSendBackward={canSendBackward()}
          canUndo={canUndo()}
          centerGuidesEnabled={centerGuidesEnabled}
          cornerRadius={
            selectedImageBox
              ? (selectedImageBox.cornerRadius ?? DEFAULT_CORNER_RADIUS)
              : undefined
          }
          gridSize={gridSize}
          gridViewMode={gridViewMode}
          onBringForward={bringForward}
          onCenterGuidesChange={setCenterGuidesEnabled}
          onCornerRadiusChange={(value) => {
            if (selectedImageBox) {
              setBoxCornerRadius(selectedImageBox.id, value);
            }
          }}
          onGridSizeChange={setGridSize}
          onGridViewModeChange={setGridViewMode}
          onReset={resetLayout}
          onSendBackward={sendBackward}
          onUndo={undo}
          toolbarEnd={toolbarEnd}
        />

        {/* Letterbox: maintains 16:9 ratio matching the presentation viewport */}
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-editor-surface p-4">
          <div className="relative aspect-video max-h-full w-full shadow-xl ring-1 ring-border/50">
            {/* Canvas surface — coords 0-100% match the presentation content area exactly */}
            {/* biome-ignore lint/a11y/noStaticElementInteractions: drop surface requires drag events. */}
            {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: drop surface requires drag events. */}
            <div
              className={`@container absolute inset-0 bg-editor-surface ${
                dragOverCanvas ? "ring-2 ring-primary ring-inset" : ""
              }`}
              onDragLeave={handleCanvasDragLeave}
              onDragOver={handleCanvasDragOver}
              onDrop={handleCanvasDrop}
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) {
                  setSelectedBoxId(null);
                }
              }}
              ref={canvasRef}
              style={getDeckTypographyStyle(typography)}
            >
              {/* Under the grid and every box; it never takes clicks, so a
                  click on it still lands on the canvas and deselects. */}
              <ShaderBackground settings={shaderSettings} shader={shader} />
              {/* grid */}
              {gridViewMode !== "off" && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 opacity-[0.04]"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right,currentColor 1px,transparent 1px),linear-gradient(to bottom,currentColor 1px,transparent 1px)",
                    backgroundSize: `${gridSize}% ${gridSize}%`,
                  }}
                />
              )}
              {centerGuidesEnabled && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-primary/15"
                />
              )}
              {centerGuidesEnabled && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-primary/15"
                />
              )}
              {centerGuidesEnabled &&
                dragAlignment.active &&
                dragAlignment.xCentered && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0 left-1/2 z-30 w-px -translate-x-1/2"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(to bottom, rgb(59 130 246) 0 4px, transparent 4px 8px)",
                    }}
                  />
                )}
              {centerGuidesEnabled &&
                dragAlignment.active &&
                dragAlignment.yCentered && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 top-1/2 z-30 h-px -translate-y-1/2"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(to right, rgb(239 68 68) 0 4px, transparent 4px 8px)",
                    }}
                  />
                )}

              {/* empty state */}
              {boxes.length === 0 && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <p className="text-[11px] text-muted-foreground/50">
                    Drag or click a section to add it here
                  </p>
                </div>
              )}

              {/* nodes */}
              {/* biome-ignore lint/complexity/noExcessiveCognitiveComplexity: complex rendering is intentional for editor canvas nodes. */}
              {boxes.map((box) => {
                const isSeparator = box.kind === "separator";
                const isComponent = box.kind === "component";
                const isImage = box.kind === "image";
                const isYoutube = box.kind === "youtube";
                const isTwitter = box.kind === "twitter";
                const isShape = box.kind === "shape";
                const isText = box.kind === "text";
                const isPageNumber = box.kind === "page-number";
                const isTimer = box.kind === "timer";
                const isQrCode = box.kind === "qr-code";
                const isUrlQr = box.kind === "url-qr";
                const isDecorative =
                  isImage ||
                  isYoutube ||
                  isTwitter ||
                  isShape ||
                  isText ||
                  isPageNumber ||
                  isTimer ||
                  isQrCode ||
                  isUrlQr;
                const section =
                  isSeparator || isDecorative
                    ? undefined
                    : sections.find(
                        (s, i) =>
                          s.id === box.sectionId ||
                          `s${i}-${s.id.slice(0, 30)}` === box.sectionId
                      );
                const Component = isComponent
                  ? getMdxComponentByName(
                      box.componentName ?? "",
                      uploadedWidgets
                    )
                  : null;
                const isOrphaned = !(
                  isSeparator ||
                  isComponent ||
                  isDecorative ||
                  section
                );
                const textStyle: CanvasTextStyle =
                  box.textStyle ?? (isText ? "subtitle" : "body");
                const showTextStyleBadge =
                  isText ||
                  !(isOrphaned || isSeparator || isComponent || isDecorative);
                const sectionHeading = section?.heading ?? "";
                const bodyContent = parseBodyContent(section?.content ?? "");
                const serializedBody = section
                  ? serializedSectionBodies[section.id]
                  : undefined;
                // Typeset styles every variant, so fonts, size and rhythm
                // match the presented slide while the MDX is still compiling.
                let bodyContentNode: ReactNode = (
                  <div className={SLIDE_MARKDOWN_BODY_CLASSES}>
                    <p className="wrap-break-word">
                      {bodyContent.paragraphs[0]}
                    </p>
                  </div>
                );
                if (serializedBody) {
                  bodyContentNode = (
                    <div className={SLIDE_MARKDOWN_BODY_CLASSES}>
                      <MDXRemote {...serializedBody} components={components} />
                    </div>
                  );
                } else if (bodyContent.listItems.length > 0) {
                  bodyContentNode = (
                    <div className={SLIDE_MARKDOWN_BODY_CLASSES}>
                      <ul>
                        {bodyContent.listItems.map((item) => (
                          <li className="wrap-break-word" key={item}>
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                }
                return (
                  // biome-ignore lint/a11y/noStaticElementInteractions: drag/resize surface is pointer-driven with nested controls.
                  // biome-ignore lint/a11y/noNoninteractiveElementInteractions: this container intentionally handles drag initiation.
                  <div
                    className={`group absolute cursor-grab overflow-visible rounded-md active:cursor-grabbing ${
                      box.id === selectedBoxId
                        ? "ring-2 ring-primary/80"
                        : "hover:ring-2 hover:ring-primary/80"
                    } ${
                      isOrphaned
                        ? "border border-amber-400/70 bg-amber-50/80 dark:bg-amber-950/30"
                        : ""
                    }`}
                    key={box.id}
                    onMouseDown={(e) => startMove(e, box.id)}
                    style={{
                      left: `${box.x}%`,
                      top: `${box.y}%`,
                      width: `${box.w}%`,
                      height: `${box.h}%`,
                    }}
                  >
                    {showTextStyleBadge && (
                      <span
                        className={`${BOX_CONTROL_REVEAL_CLASSES} absolute left-1/2 -translate-x-1/2 ${getFloatingControlPosition(box.y)}`}
                        data-nodrag
                      >
                        <span
                          className={`${BOX_CONTROL_BACKING_CLASSES} gap-1 shadow-md`}
                        >
                          <Button
                            aria-label={`Text style: ${getTextStyleLabel(textStyle)}. Click to change.`}
                            className="text-muted-foreground"
                            onClick={() => cycleBoxTextStyle(box.id)}
                            size="xs"
                            title="Change text style"
                            variant="outline"
                          >
                            {getTextStyleLabel(textStyle)}
                          </Button>
                          {isText && (
                            <Button
                              aria-label="Text color. Click to change."
                              className="text-muted-foreground"
                              onClick={() => setColorDialogBoxId(box.id)}
                              size="xs"
                              title="Change text color"
                              variant="outline"
                            >
                              <span
                                aria-hidden
                                className={`size-2.5 rounded-full border border-border ${
                                  box.textColor ? "" : "bg-foreground"
                                }`}
                                style={
                                  box.textColor
                                    ? { backgroundColor: box.textColor }
                                    : undefined
                                }
                              />
                              Color
                            </Button>
                          )}
                        </span>
                      </span>
                    )}
                    <span
                      className={`${BOX_CONTROL_REVEAL_CLASSES} ${BOX_CONTROL_BACKING_CLASSES} absolute top-1.5 right-1.5 shadow-sm`}
                      data-nodrag
                    >
                      <Button
                        aria-label="Remove from slide"
                        onClick={() => removeBox(box.id)}
                        size="icon-xs"
                        title="Remove from slide"
                        variant="destructive"
                      >
                        <XIcon />
                      </Button>
                    </span>

                    <div className="relative z-10 h-full overflow-hidden p-2.5">
                      {isOrphaned && (
                        <p className="mb-1 rounded-sm bg-amber-100 px-1.5 py-1 text-[10px] text-amber-900 dark:bg-amber-900/50 dark:text-amber-100">
                          Orphaned node: matching <code>##</code> section not
                          found.
                        </p>
                      )}
                      {isSeparator && (
                        <div
                          className={`flex h-full w-full ${
                            box.h > box.w ? "justify-center" : "items-center"
                          }`}
                        >
                          <div
                            className={`rounded-full bg-foreground/70 ${
                              box.h > box.w
                                ? "h-full w-[3px]"
                                : "h-[3px] w-full"
                            }`}
                          />
                        </div>
                      )}
                      {isComponent && (
                        <div className="h-full w-full text-foreground">
                          {Component ? (
                            <FitToBox>
                              <Component />
                            </FitToBox>
                          ) : (
                            <p className="mb-1 rounded-sm bg-amber-100 px-1.5 py-1 text-[10px] text-amber-900 dark:bg-amber-900/50 dark:text-amber-100">
                              Unknown component:{" "}
                              <code>{box.componentName}</code>
                            </p>
                          )}
                        </div>
                      )}
                      {isImage && (
                        <div
                          className={`h-full w-full overflow-hidden ${CORNER_RADIUS_CLASSES[box.cornerRadius ?? DEFAULT_CORNER_RADIUS]}`}
                        >
                          {box.imageUrl ? (
                            <CanvasImage box={box} />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center rounded border border-muted-foreground/40 border-dashed text-[10px] text-muted-foreground">
                              No URL set
                            </div>
                          )}
                        </div>
                      )}
                      {isYoutube && (
                        <div className="h-full w-full overflow-hidden rounded">
                          {box.youtubeUrl ? (
                            <YoutubePreview url={box.youtubeUrl} />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center rounded border border-muted-foreground/40 border-dashed text-[10px] text-muted-foreground">
                              No URL set
                            </div>
                          )}
                        </div>
                      )}
                      {isTwitter && (
                        <div className="h-full w-full overflow-hidden rounded">
                          {box.twitterUrl ? (
                            <TweetPreview url={box.twitterUrl} />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center rounded border border-muted-foreground/40 border-dashed text-[10px] text-muted-foreground">
                              No URL set
                            </div>
                          )}
                        </div>
                      )}
                      {isShape && (
                        <div
                          className={`h-full w-full ${box.shapeType === "circle" ? "rounded-full" : "rounded-sm"}`}
                          style={{
                            backgroundColor: box.shapeColor ?? "#818cf8",
                            clipPath: box.shapeType
                              ? SHAPE_CLIP_PATHS[box.shapeType]
                              : undefined,
                          }}
                        />
                      )}
                      {isText && (
                        <div className="h-full w-full overflow-hidden">
                          <p
                            className={`wrap-break-word ${getTextStyleClasses(textStyle)}`}
                            style={{ color: box.textColor }}
                          >
                            {box.staticText || "Text box"}
                          </p>
                        </div>
                      )}
                      {isPageNumber && (
                        <div className="flex h-full w-full items-center justify-center font-mono text-[clamp(0.75rem,2cqw,1.5rem)] text-foreground/70">
                          1 / N
                        </div>
                      )}
                      {isTimer && (
                        <div className="flex h-full w-full items-center justify-center font-mono text-[clamp(0.75rem,2cqw,1.5rem)] text-foreground/70">
                          00:00
                        </div>
                      )}
                      {isQrCode && (
                        <div className="flex h-full w-full items-center justify-center">
                          {qrImageUrl ? (
                            <Image
                              alt="Notes QR code"
                              className="h-full w-full object-contain"
                              height={200}
                              src={qrImageUrl}
                              unoptimized
                              width={200}
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center rounded border border-muted-foreground/40 border-dashed text-[10px] text-muted-foreground">
                              Save deck for QR
                            </div>
                          )}
                        </div>
                      )}
                      {isUrlQr && (
                        <div className="flex h-full w-full items-center justify-center">
                          {box.customQrUrl ? (
                            <Image
                              alt="QR code"
                              className="h-full w-full object-contain"
                              height={200}
                              src={`/api/qr?url=${encodeURIComponent(box.customQrUrl)}`}
                              unoptimized
                              width={200}
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center rounded border border-muted-foreground/40 border-dashed text-[10px] text-muted-foreground">
                              No URL set
                            </div>
                          )}
                        </div>
                      )}
                      {!(
                        isOrphaned ||
                        isSeparator ||
                        isComponent ||
                        isDecorative
                      ) && (
                        <div className="h-full w-full overflow-auto text-foreground">
                          {textStyle === "body" ? (
                            <div className="flex flex-col gap-(--slide-flow)">
                              <p
                                className={`wrap-break-word ${SLIDE_SECTION_HEADING_CLASSES}`}
                              >
                                {sectionHeading}
                              </p>
                              {bodyContentNode}
                            </div>
                          ) : (
                            <p
                              className={`wrap-break-word h-full w-full select-none ${getTextStyleClasses(textStyle)}`}
                            >
                              {sectionHeading}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* resize corner handles */}
                    {(["nw", "ne", "sw", "se"] as ResizeEdge[]).map((edge) => (
                      <button
                        aria-label={`Resize ${edge}`}
                        className={`absolute z-30 h-2.5 w-2.5 rounded-sm border-2 border-blue-500 bg-white opacity-0 transition-opacity group-hover:opacity-100 dark:bg-neutral-700 ${getCornerResizeClass(
                          edge
                        )}`}
                        data-nodrag
                        key={edge}
                        onMouseDown={(e) => startResize(e, box.id, edge)}
                        type="button"
                      />
                    ))}
                    {/* resize edge handles */}
                    {(["n", "s", "e", "w"] as ResizeEdge[]).map((edge) => (
                      <button
                        aria-label={`Resize ${edge}`}
                        className={`absolute z-30 opacity-0 transition-opacity group-hover:opacity-100 ${getEdgeResizeClass(
                          edge
                        )}`}
                        data-nodrag
                        key={edge}
                        onMouseDown={(e) => startResize(e, box.id, edge)}
                        type="button"
                      />
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <TextColorDialog
        onOpenChange={(open) => {
          if (!open) {
            setColorDialogBoxId(null);
          }
        }}
        onSave={(color) => {
          if (colorDialogBox) {
            setBoxTextColor(colorDialogBox.id, color);
          }
          setColorDialogBoxId(null);
        }}
        open={colorDialogBox !== undefined}
        value={colorDialogBox?.textColor}
      />
    </div>
  );
}
