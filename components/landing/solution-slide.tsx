"use client";

import { CaretUp } from "@phosphor-icons/react";
import {
  addTransitionType,
  type PointerEvent,
  startTransition,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  getSlideTransitionClasses,
  isSlideTransitionId,
  SLIDE_BACK_TYPE,
  SLIDE_FORWARD_TYPE,
  SLIDE_TRANSITIONS,
  type SlideTransitionClasses,
  type SlideTransitionId,
} from "@/lib/deck-transitions";
import {
  DEFAULT_DECK_TYPOGRAPHY,
  type DeckTypography,
  getDeckTypographyStyle,
  getSlideFont,
} from "@/lib/deck-typeset";

import LiveEditorCanvas, {
  type CanvasNode,
  type CanvasNodeKind,
  type CanvasSlide,
  type NodeGesture,
} from "./live-editor-canvas";
import PresentationCanvas from "./presentation-canvas";
import SidebarCanvas, {
  type SidebarFeature,
  type SidebarGroup,
} from "./sidebar-canvas";
import SlideBar from "./slide-bar";

interface Section {
  readonly body: string;
  readonly id: string;
  readonly title: string;
}

interface NodeDrag {
  gesture: NodeGesture;
  nodeId: string;
  slideIndex: number;
  startH: number;
  startPx: number;
  startPy: number;
  startW: number;
  startX: number;
  startY: number;
}

const SECTIONS: Section[] = [
  {
    id: "s1",
    title: "My Presentation",
    body: "# My Presentation\n\nWelcome to the future of slides.\nWrite it once. Present anywhere.",
  },
  {
    id: "s2",
    title: "Key Features",
    body: "## Key Features\n\n- Markdown first\n- Instant slide structure\n- React where you need it",
  },
  {
    id: "s3",
    title: "Get Started",
    body: "## Get Started\n\n1. Write your markdown\n2. Hit present\n\nSign up free today ->",
  },
];

/** Card layout, in % of the canvas. */
const CARD_X = 8;
const CARD_TOP = 12;
const CARD_WIDTH = 78;
const MIN_CARD_WIDTH = 15;
const MIN_CARD_HEIGHT = 10;
const NODE_GAP = 4;
const LAST_NODE_TOP = 78;

/** Fonts: pairings from the app's font list. The first is the default. */
const FONT_PRESETS: readonly {
  id: string;
  typography: DeckTypography;
}[] = [
  { id: "default", typography: DEFAULT_DECK_TYPOGRAPHY },
  {
    id: "editorial",
    typography: {
      ...DEFAULT_DECK_TYPOGRAPHY,
      heading: "playfair-display",
      body: "lora",
    },
  },
  {
    id: "grotesk",
    typography: {
      ...DEFAULT_DECK_TYPOGRAPHY,
      heading: "space-grotesk",
      body: "inter",
    },
  },
  {
    id: "mono",
    typography: {
      ...DEFAULT_DECK_TYPOGRAPHY,
      heading: "jetbrains-mono",
      body: "jetbrains-mono",
    },
  },
];

/** Elements and Widgets the sandbox can put on a slide, with their card width. */
const ADDABLE: readonly {
  feature: SidebarFeature;
  kind: Exclude<CanvasNodeKind, "section">;
  label: string;
  width: number;
}[] = [
  { feature: "elements", kind: "timer", label: "Timer", width: 30 },
  { feature: "elements", kind: "emoji", label: "Emoji", width: 22 },
  { feature: "widgets", kind: "counter", label: "<Counter />", width: 46 },
  { feature: "widgets", kind: "clock", label: "<Clock />", width: 40 },
];
const PAGE_NUMBER_ID = "page-number";

function sectionNode(section: Section): CanvasNode {
  return {
    id: `node-${section.id}`,
    kind: "section",
    sectionId: section.id,
    body: section.body,
    x: CARD_X,
    y: CARD_TOP,
    w: CARD_WIDTH,
  };
}

/** The landing demo lists only the first few transitions (None, Fade, Slide, Zoom). */
const LANDING_TRANSITION_COUNT = 4;

/** One slide per heading, as the app splits a deck. */
const INITIAL_SLIDES: CanvasSlide[] = SECTIONS.map((section) => ({
  id: `slide-${section.id}`,
  nodes: [sectionNode(section)],
}));

/** View-transition classes, with the square corners of the editor preview. */
function getTransitionClasses(id: SlideTransitionId): SlideTransitionClasses {
  const classes = getSlideTransitionClasses(id);
  return {
    default: `${classes.default} vt-preview`,
    [SLIDE_FORWARD_TYPE]: `${classes[SLIDE_FORWARD_TYPE]} vt-preview`,
    [SLIDE_BACK_TYPE]: `${classes[SLIDE_BACK_TYPE]} vt-preview`,
  };
}
/** Top of the next card: just under the lowest card on the canvas. */
function getNextNodeTop(canvas: HTMLDivElement | null): number {
  if (!canvas || canvas.clientHeight === 0) {
    return CARD_TOP;
  }
  let bottom = 0;
  for (const card of canvas.querySelectorAll<HTMLElement>(
    "[data-canvas-node]"
  )) {
    bottom = Math.max(bottom, card.offsetTop + card.offsetHeight);
  }
  if (bottom === 0) {
    return CARD_TOP;
  }
  return Math.min(
    (bottom / canvas.clientHeight) * 100 + NODE_GAP,
    LAST_NODE_TOP
  );
}

/**
 * A card's box after dragging one of its resize handles by (dx, dy), in % of
 * the canvas. North and west handles move the card's edge as well as its size,
 * as in the layout editor.
 */
function resizeBox(
  drag: NodeDrag,
  dx: number,
  dy: number
): Pick<CanvasNode, "h" | "w" | "x" | "y"> {
  const edge = drag.gesture;
  let { startX: x, startY: y, startW: w, startH: h } = drag;
  if (edge.includes("e")) {
    w = clamp(drag.startW + dx, MIN_CARD_WIDTH, 100 - drag.startX);
  }
  if (edge.includes("w")) {
    const right = drag.startX + drag.startW;
    x = clamp(drag.startX + dx, 0, right - MIN_CARD_WIDTH);
    w = right - x;
  }
  if (edge.includes("s")) {
    h = clamp(drag.startH + dy, MIN_CARD_HEIGHT, 100 - drag.startY);
  }
  if (edge.includes("n")) {
    const bottom = drag.startY + drag.startH;
    y = clamp(drag.startY + dy, 0, bottom - MIN_CARD_HEIGHT);
    h = bottom - y;
  }
  return { x, y, w, h };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function getFontsLabel(typography: DeckTypography): string {
  const heading = getSlideFont(typography.heading).label;
  const body = getSlideFont(typography.body).label;
  return heading === body ? heading : `${heading} / ${body}`;
}

export default function SolutionSlide() {
  const [slides, setSlides] = useState<CanvasSlide[]>(INITIAL_SLIDES);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [showPageNumber, setShowPageNumber] = useState(false);
  const [fontPresetId, setFontPresetId] = useState("default");
  const [transition, setTransition] = useState<SlideTransitionId>("none");
  const [drag, setDrag] = useState<NodeDrag | null>(null);
  /** Bumped by reset so widgets (counter, timer) start over too. */
  const [resetCount, setResetCount] = useState(0);
  const previewRef = useRef<HTMLDivElement>(null);
  const nodeIdRef = useRef(0);

  const typography =
    FONT_PRESETS.find((preset) => preset.id === fontPresetId)?.typography ??
    DEFAULT_DECK_TYPOGRAPHY;
  const slideNodes = slides[activeSlideIndex]?.nodes ?? [];

  const groups: SidebarGroup[] = [
    {
      id: "elements",
      label: "Elements",
      options: [
        { id: PAGE_NUMBER_ID, label: "Page number", selected: showPageNumber },
        ...ADDABLE.filter((item) => item.feature === "elements").map(
          (item) => ({
            id: item.kind,
            label: item.label,
            selected: slideNodes.some((node) => node.kind === item.kind),
          })
        ),
      ],
    },
    {
      id: "widgets",
      label: "Widgets",
      options: ADDABLE.filter((item) => item.feature === "widgets").map(
        (item) => ({
          id: item.kind,
          label: item.label,
          selected: slideNodes.some((node) => node.kind === item.kind),
        })
      ),
    },
    {
      id: "fonts",
      label: "Fonts",
      options: FONT_PRESETS.map((preset) => ({
        id: preset.id,
        label: getFontsLabel(preset.typography),
        selected: preset.id === fontPresetId,
      })),
    },
    {
      id: "transitions",
      label: "Transitions",
      options: SLIDE_TRANSITIONS.slice(0, LANDING_TRANSITION_COUNT).map(
        (item) => ({
          id: item.id,
          label: item.label,
          selected: item.id === transition,
        })
      ),
    },
  ];

  /** Changes slide inside a transition, so the slide's <ViewTransition> plays. */
  function goTo(index: number) {
    if (index === activeSlideIndex || index < 0 || index >= slides.length) {
      return;
    }
    startTransition(() => {
      addTransitionType(
        index > activeSlideIndex ? SLIDE_FORWARD_TYPE : SLIDE_BACK_TYPE
      );
      setActiveSlideIndex(index);
    });
  }

  /** Adds this kind of card to the current slide, or removes it if there. */
  function toggleNode(item: (typeof ADDABLE)[number]) {
    const slideIndex = activeSlideIndex;
    if (slideNodes.some((node) => node.kind === item.kind)) {
      setSlides((prev) =>
        prev.map((slide, index) =>
          index === slideIndex
            ? {
                ...slide,
                nodes: slide.nodes.filter((node) => node.kind !== item.kind),
              }
            : slide
        )
      );
      return;
    }
    nodeIdRef.current += 1;
    const node: CanvasNode = {
      id: `${item.kind}-${nodeIdRef.current}`,
      kind: item.kind,
      body: "",
      x: CARD_X,
      y: getNextNodeTop(previewRef.current),
      w: item.width,
    };
    setSlides((prev) =>
      prev.map((slide, index) =>
        index === slideIndex
          ? { ...slide, nodes: [...slide.nodes, node] }
          : slide
      )
    );
  }

  function handleChoose(feature: SidebarFeature, optionId: string) {
    if (feature === "fonts") {
      const preset = FONT_PRESETS.find((item) => item.id === optionId);
      if (preset) {
        setFontPresetId(preset.id);
      }
      return;
    }
    if (feature === "transitions") {
      if (isSlideTransitionId(optionId)) {
        setTransition(optionId);
      }
      return;
    }
    if (optionId === PAGE_NUMBER_ID) {
      setShowPageNumber(!showPageNumber);
      return;
    }
    const item = ADDABLE.find((entry) => entry.kind === optionId);
    if (item) {
      toggleNode(item);
    }
  }

  /**
   * Clicking a section in presentation.mdx shows its slide, and puts the
   * section's card back if it was deleted.
   */
  function handleSelectSection(sectionIndex: number) {
    const section = SECTIONS[sectionIndex];
    if (!section) {
      return;
    }
    setSlides((prev) =>
      prev.map((slide, index) => {
        const hasCard = slide.nodes.some(
          (node) => node.sectionId === section.id
        );
        if (index !== sectionIndex || hasCard) {
          return slide;
        }
        return { ...slide, nodes: [sectionNode(section), ...slide.nodes] };
      })
    );
    goTo(sectionIndex);
  }

  useEffect(() => {
    if (!drag) {
      return;
    }

    function onMove(event: globalThis.PointerEvent) {
      const canvas = previewRef.current;
      if (!(canvas && drag)) {
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const dx = ((event.clientX - drag.startPx) / rect.width) * 100;
      const dy = ((event.clientY - drag.startPy) / rect.height) * 100;

      function update(node: CanvasNode): CanvasNode {
        if (!drag) {
          return node;
        }
        if (drag.gesture !== "move") {
          return { ...node, ...resizeBox(drag, dx, dy) };
        }
        return {
          ...node,
          x: clamp(drag.startX + dx, 0, 100 - node.w),
          y: clamp(drag.startY + dy, 0, 100 - (node.h ?? MIN_CARD_HEIGHT)),
        };
      }

      setSlides((prev) =>
        prev.map((slide, index) =>
          index === drag.slideIndex
            ? {
                ...slide,
                nodes: slide.nodes.map((node) =>
                  node.id === drag.nodeId ? update(node) : node
                ),
              }
            : slide
        )
      );
    }

    function onUp() {
      setDrag(null);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [drag]);

  function handleNodePointerDown(
    event: PointerEvent<HTMLElement>,
    node: CanvasNode,
    gesture: NodeGesture
  ) {
    event.preventDefault();
    const canvas = previewRef.current;
    const card = event.currentTarget.closest<HTMLElement>("[data-canvas-node]");
    const startH =
      canvas && card ? (card.offsetHeight / canvas.clientHeight) * 100 : 0;
    setDrag({
      gesture,
      nodeId: node.id,
      slideIndex: activeSlideIndex,
      startPx: event.clientX,
      startPy: event.clientY,
      startX: node.x,
      startY: node.y,
      startW: node.w,
      startH: node.h ?? startH,
    });
  }

  /** Back to how the section loads: every card, setting and slide. */
  function handleReset() {
    setDrag(null);
    setSlides(INITIAL_SLIDES);
    setActiveSlideIndex(0);
    setShowPageNumber(false);
    setFontPresetId("default");
    setTransition("none");
    setResetCount((count) => count + 1);
  }

  function handleDeleteNode(slideIndex: number, nodeId: string) {
    setSlides((prev) =>
      prev.map((slide, index) =>
        index === slideIndex
          ? {
              ...slide,
              nodes: slide.nodes.filter((node) => node.id !== nodeId),
            }
          : slide
      )
    );
  }

  return (
    <section className="landing-section sticky top-0 z-3 flex h-svh flex-col overflow-hidden border-border border-b bg-background">
      <SlideBar left="03 / 07" right="THE SOLUTION" />

      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-6 p-6 sm:p-8">
        <h2 className="text-center font-semibold text-[clamp(2.25rem,4.6vw,3.75rem)] leading-[1.08] tracking-[-0.025em]">
          Markdown in. <span className="opacity-35">Done.</span>
        </h2>

        {/* Mobile fallback */}
        <div className="flex flex-col gap-3 border border-border bg-card p-6 text-center sm:hidden">
          <p className="font-mono text-[11px] text-muted-foreground uppercase tracking-[0.12em]">
            Interactive Demo
          </p>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Turn markdown into slides, then add elements, widgets, fonts and
            transitions in a live canvas. Best on desktop.
          </p>
        </div>

        <div className="hidden h-[390px] w-full grid-cols-3 items-stretch gap-3 sm:grid">
          <PresentationCanvas
            onSelectSection={handleSelectSection}
            sections={SECTIONS}
          />

          <SidebarCanvas groups={groups} onChoose={handleChoose} />

          <LiveEditorCanvas
            activeSlide={slides[activeSlideIndex]}
            activeSlideIndex={activeSlideIndex}
            key={resetCount}
            onDeleteNode={handleDeleteNode}
            onNextSlide={() => goTo(activeSlideIndex + 1)}
            onNodePointerDown={handleNodePointerDown}
            onPreviousSlide={() => goTo(activeSlideIndex - 1)}
            onReset={handleReset}
            previewRef={previewRef}
            showPageNumber={showPageNumber}
            slidesLength={slides.length}
            transitionClasses={getTransitionClasses(transition)}
            typographyStyle={getDeckTypographyStyle(typography)}
          />
        </div>
      </div>

      <SlideBar
        center
        left=""
        position="bottom"
        right={
          <span className="inline-flex items-center gap-1.5">
            TRY IT
            <CaretUp
              className="animation-duration-[1.6s] motion-safe:animate-bounce"
              size={12}
            />
          </span>
        }
      />
    </section>
  );
}
