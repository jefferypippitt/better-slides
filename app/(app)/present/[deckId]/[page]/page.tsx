import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Tweet } from "react-tweet";
import { ClientWidgetSlot } from "@/components/mdx/client-widget-slot";
import { FitToBox } from "@/components/mdx/fit-to-box";
import {
  ClickStepGate,
  ClickSteppedMdx,
} from "@/components/present/click-step";
import { SlideTransitionFrame } from "@/components/present/slide-transition-frame";
import { TimerBox } from "@/components/present/timer-box";
import { CanvasImage } from "@/components/slides/canvas-image";
import { ShaderBackground } from "@/components/slides/shader-background";
import {
  CORNER_RADIUS_CLASSES,
  DEFAULT_CORNER_RADIUS,
} from "@/lib/corner-radius";
import { resolveSlideBackground } from "@/lib/deck-shaders";
import {
  getDeckTypographyStyle,
  resolveSlideTypography,
  SLIDE_MARKDOWN_BODY_CLASSES,
  SLIDE_MARKDOWN_LAYOUT_CLASSES,
  SLIDE_SECTION_HEADING_CLASSES,
  SLIDE_TEXT_STYLE_CLASSES,
  type SlideTextStyle,
} from "@/lib/deck-typeset";
import { extractTweetId, toYoutubeEmbedUrl } from "@/lib/embeds";
import { getImageBoxUrls, removeMarkdownImages } from "@/lib/image-boxes";
import type { MarkdownSection } from "@/lib/sections";
import { parseMarkdownSections } from "@/lib/sections";
import { SHAPE_CLIP_PATHS } from "@/lib/shapes";
import { getWidgetBoxNames, removeWidgetTags } from "@/lib/widget-boxes";
import { getAuthorizedDeckForPresent } from "@/server/present";

export const dynamic = "force-dynamic";

const HEADING_PREFIX_RE = /^#{1,6}\s+/;
const PRESENT_FRAME_CLASSES =
  "slide-view @container absolute inset-4 overflow-hidden rounded-2xl bg-background";
/** Markdown-only decks render each section as a whole slide, styled by typeset. */
const STANDARD_SLIDE_MARKDOWN_CLASSES = "typeset typeset-slide";

interface RenderCanvasBoxArgs {
  box: NonNullable<
    Awaited<ReturnType<typeof getAuthorizedDeckForPresent>>
  >["slides"][number]["canvasLayout"][number];
  deckId: string;
  /** Markdown images this slide shows in their own boxes. */
  imageBoxUrls: string[];
  sectionById: Map<string, MarkdownSection>;
  slideCount: number;
  slideIndex: number;
  uploadedWidgets: { compiledJs: string; componentName: string }[];
  /** Widgets this slide shows in their own boxes. */
  widgetBoxNames: string[];
}

interface Props {
  params: Promise<{ deckId: string; page: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { deckId, page } = await params;
  const deck = await getAuthorizedDeckForPresent(deckId);
  if (!deck) {
    return {
      title: "Presentation",
      description: "Present your deck in full-screen mode.",
    };
  }

  const totalSlides =
    deck.slides.length > 0
      ? deck.slides.length
      : parseMarkdownSections(deck.mdx).length;
  const requestedSlide = Number.parseInt(page, 10);
  const slideNumber =
    Number.isFinite(requestedSlide) && requestedSlide > 0 ? requestedSlide : 1;
  const boundedSlide = Math.min(slideNumber, Math.max(totalSlides, 1));

  return {
    title: `${deck.title} | Slide ${boundedSlide}`,
    description: `Presenting ${deck.title} (${boundedSlide} of ${Math.max(totalSlides, 1)}).`,
  };
}

function getTextStyleClasses(textStyle: SlideTextStyle): string {
  return SLIDE_TEXT_STYLE_CLASSES[textStyle];
}

function stripSectionHeading(content: string): string {
  const lines = content.split("\n");
  const first = lines[0]?.trimStart() ?? "";
  if (HEADING_PREFIX_RE.test(first)) {
    return lines.slice(1).join("\n").trim();
  }
  return content.trim();
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: each canvas box kind is an explicit branch; co-location is intentional.
function renderCanvasBox({
  box,
  deckId,
  imageBoxUrls,
  sectionById,
  slideIndex,
  slideCount,
  uploadedWidgets,
  widgetBoxNames,
}: RenderCanvasBoxArgs) {
  if (box.kind === "separator") {
    const isVertical = box.h > box.w;
    return (
      <div
        className={`absolute flex ${isVertical ? "justify-center" : "items-center"}`}
        key={box.id}
        style={{
          height: `${box.h}%`,
          left: `${box.x}%`,
          top: `${box.y}%`,
          width: `${box.w}%`,
        }}
      >
        <div
          className={`rounded-full bg-foreground/70 ${
            isVertical ? "h-full w-[4px]" : "h-[4px] w-full"
          }`}
        />
      </div>
    );
  }

  if (box.kind === "component") {
    if (!box.componentName?.trim()) {
      return null;
    }
    return (
      <div
        className="absolute overflow-hidden p-3"
        key={box.id}
        style={{
          height: `${box.h}%`,
          left: `${box.x}%`,
          top: `${box.y}%`,
          width: `${box.w}%`,
        }}
      >
        <FitToBox>
          <ClientWidgetSlot
            componentName={box.componentName}
            uploadedWidgets={uploadedWidgets}
          />
        </FitToBox>
      </div>
    );
  }

  if (box.kind === "image") {
    if (!box.imageUrl) {
      return null;
    }
    return (
      <ClickStepGate key={box.id} slideNumber={slideIndex + 1} step={box.step}>
        <div
          className={`absolute overflow-hidden ${CORNER_RADIUS_CLASSES[box.cornerRadius ?? DEFAULT_CORNER_RADIUS]}`}
          style={{
            height: `${box.h}%`,
            left: `${box.x}%`,
            top: `${box.y}%`,
            width: `${box.w}%`,
          }}
        >
          <CanvasImage box={box} />
        </div>
      </ClickStepGate>
    );
  }

  if (box.kind === "youtube") {
    if (!box.youtubeUrl) {
      return null;
    }
    const embedUrl = toYoutubeEmbedUrl(box.youtubeUrl);
    if (!embedUrl) {
      return null;
    }
    return (
      <div
        className="absolute overflow-hidden"
        key={box.id}
        style={{
          height: `${box.h}%`,
          left: `${box.x}%`,
          top: `${box.y}%`,
          width: `${box.w}%`,
        }}
      >
        <iframe
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="h-full w-full"
          src={embedUrl}
          title="YouTube video"
        />
      </div>
    );
  }

  if (box.kind === "twitter") {
    const tweetId = box.twitterUrl ? extractTweetId(box.twitterUrl) : null;
    if (!tweetId) {
      return null;
    }
    return (
      <div
        className="absolute flex items-center justify-center overflow-hidden"
        key={box.id}
        style={{
          height: `${box.h}%`,
          left: `${box.x}%`,
          top: `${box.y}%`,
          width: `${box.w}%`,
        }}
      >
        <div className="h-full w-full [&>div]:bg-transparent! [&_.react-tweet-tweet]:bg-transparent!">
          <Tweet id={tweetId} />
        </div>
      </div>
    );
  }

  if (box.kind === "shape") {
    return (
      <div
        className="absolute"
        key={box.id}
        style={{
          height: `${box.h}%`,
          left: `${box.x}%`,
          top: `${box.y}%`,
          width: `${box.w}%`,
        }}
      >
        <div
          className={`h-full w-full ${box.shapeType === "circle" ? "rounded-full" : "rounded-sm"}`}
          style={{
            backgroundColor: box.shapeColor ?? "#818cf8",
            clipPath: box.shapeType
              ? SHAPE_CLIP_PATHS[box.shapeType]
              : undefined,
          }}
        />
      </div>
    );
  }

  if (box.kind === "text") {
    if (!box.staticText?.trim()) {
      return null;
    }
    const textStyle = box.textStyle ?? "subtitle";
    return (
      <div
        className="absolute overflow-hidden p-3"
        key={box.id}
        style={{
          height: `${box.h}%`,
          left: `${box.x}%`,
          top: `${box.y}%`,
          width: `${box.w}%`,
        }}
      >
        <p
          className={`wrap-break-word ${getTextStyleClasses(textStyle)}`}
          style={{ color: box.textColor }}
        >
          {box.staticText}
        </p>
      </div>
    );
  }

  if (box.kind === "page-number") {
    return (
      <div
        className="absolute flex items-center justify-center font-mono text-[clamp(0.75rem,2cqw,1.5rem)] text-foreground/70"
        key={box.id}
        style={{
          height: `${box.h}%`,
          left: `${box.x}%`,
          top: `${box.y}%`,
          width: `${box.w}%`,
        }}
      >
        {slideIndex + 1} / {slideCount}
      </div>
    );
  }

  if (box.kind === "timer") {
    return (
      <div
        className="absolute"
        key={box.id}
        style={{
          height: `${box.h}%`,
          left: `${box.x}%`,
          top: `${box.y}%`,
          width: `${box.w}%`,
        }}
      >
        <TimerBox />
      </div>
    );
  }

  if (box.kind === "qr-code") {
    return (
      <div
        className="absolute flex items-center justify-center p-2"
        key={box.id}
        style={{
          height: `${box.h}%`,
          left: `${box.x}%`,
          top: `${box.y}%`,
          width: `${box.w}%`,
        }}
      >
        <Image
          alt="Notes QR code"
          className="h-full w-full object-contain"
          height={300}
          src={`/api/notes-qr/${deckId}`}
          unoptimized
          width={300}
        />
      </div>
    );
  }

  if (box.kind === "url-qr") {
    if (!box.customQrUrl) {
      return null;
    }
    return (
      <div
        className="absolute flex items-center justify-center p-2"
        key={box.id}
        style={{
          height: `${box.h}%`,
          left: `${box.x}%`,
          top: `${box.y}%`,
          width: `${box.w}%`,
        }}
      >
        <Image
          alt="QR code"
          className="h-full w-full object-contain"
          height={300}
          src={`/api/qr?url=${encodeURIComponent(box.customQrUrl)}`}
          unoptimized
          width={300}
        />
      </div>
    );
  }

  const section = box.sectionId ? sectionById.get(box.sectionId) : undefined;
  if (!section) {
    return null;
  }

  const textStyle = box.textStyle ?? "body";
  return (
    <div
      className="absolute overflow-hidden p-3"
      key={box.id}
      style={{
        height: `${box.h}%`,
        left: `${box.x}%`,
        top: `${box.y}%`,
        width: `${box.w}%`,
      }}
    >
      <SectionBoxContent
        imageBoxUrls={imageBoxUrls}
        section={section}
        slideNumber={slideIndex + 1}
        textStyle={textStyle}
        uploadedWidgets={uploadedWidgets}
        widgetBoxNames={widgetBoxNames}
      />
    </div>
  );
}

function SectionBoxContent({
  imageBoxUrls,
  section,
  slideNumber,
  textStyle,
  uploadedWidgets,
  widgetBoxNames,
}: {
  imageBoxUrls: string[];
  section: MarkdownSection;
  slideNumber: number;
  textStyle: "title" | "subtitle" | "body";
  uploadedWidgets: { compiledJs: string; componentName: string }[];
  widgetBoxNames: string[];
}) {
  // Title and Subtitle boxes show only the heading, as on the edit canvas.
  // A Body box leaves out widgets and images the slide already shows in
  // their own boxes.
  const bodyMdx =
    textStyle === "body"
      ? removeMarkdownImages(
          removeWidgetTags(
            stripSectionHeading(section.content),
            widgetBoxNames
          ),
          imageBoxUrls
        )
      : "";
  return (
    <div className="flex h-full flex-col gap-(--slide-flow) overflow-auto">
      {/* The heading always uses the heading font; the box style sets its size. */}
      <p
        className={`wrap-break-word ${
          textStyle === "body"
            ? SLIDE_SECTION_HEADING_CLASSES
            : getTextStyleClasses(textStyle)
        }`}
      >
        {section.heading}
      </p>
      {bodyMdx && (
        <ClickSteppedMdx
          className={SLIDE_MARKDOWN_BODY_CLASSES}
          slideNumber={slideNumber}
          source={bodyMdx}
          typeset
          uploadedWidgets={uploadedWidgets}
        />
      )}
    </div>
  );
}

export default async function SlidePage({ params }: Props) {
  const { deckId, page } = await params;
  const deck = await getAuthorizedDeckForPresent(deckId);
  if (!deck) {
    notFound();
  }
  const frameStyle = getDeckTypographyStyle(deck.typography);
  const uploadedWidgets = deck.widgets.map((widget) => ({
    compiledJs: widget.compiledJs,
    componentName: widget.componentName,
  }));

  const slideIndex = Number.parseInt(page, 10) - 1;

  // ── Canvas layout mode ──────────────────────────────────────────────────
  if (deck.slides.length > 0) {
    const slideLayout = deck.slides[slideIndex];
    if (!slideLayout) {
      notFound();
    }
    // Each slide can set its own typography on top of the deck's.
    const slideFrameStyle = getDeckTypographyStyle(
      resolveSlideTypography(deck.typography, slideLayout.typography)
    );

    const sections = parseMarkdownSections(deck.mdx);
    const sectionById = new Map<string, MarkdownSection>();
    for (const [index, section] of sections.entries()) {
      sectionById.set(section.id, section);
      // Backward compat: old IDs were s{index}-{slug}
      sectionById.set(`s${index}-${section.id.slice(0, 30)}`, section);
    }

    const isBoxRenderable = (
      box: (typeof slideLayout.canvasLayout)[number]
      // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: each box kind requires an explicit renderable check.
    ): boolean => {
      if (box.kind === "separator") {
        return true;
      }
      if (box.kind === "component") {
        return Boolean(box.componentName?.trim());
      }
      if (box.kind === "image") {
        return Boolean(box.imageUrl);
      }
      if (box.kind === "youtube") {
        return Boolean(box.youtubeUrl && toYoutubeEmbedUrl(box.youtubeUrl));
      }
      if (box.kind === "twitter") {
        return Boolean(box.twitterUrl && extractTweetId(box.twitterUrl));
      }
      if (box.kind === "shape") {
        return true;
      }
      if (box.kind === "text") {
        return Boolean(box.staticText?.trim());
      }
      if (box.kind === "page-number") {
        return true;
      }
      if (box.kind === "timer") {
        return true;
      }
      if (box.kind === "qr-code") {
        return true;
      }
      if (box.kind === "url-qr") {
        return Boolean(box.customQrUrl);
      }
      return box.sectionId ? sectionById.has(box.sectionId) : false;
    };
    const renderableBoxes = slideLayout.canvasLayout.filter(isBoxRenderable);
    const widgetBoxNames = getWidgetBoxNames(slideLayout.canvasLayout);
    const background = resolveSlideBackground(
      slideLayout,
      deck.shader,
      deck.shaderSettings
    );
    const imageBoxUrls = getImageBoxUrls(slideLayout.canvasLayout);

    // An empty canvas slide renders as a blank slide.
    return (
      <SlideTransitionFrame
        page={page}
        transition={slideLayout.transition ?? deck.transition}
      >
        <div className={PRESENT_FRAME_CLASSES} style={slideFrameStyle}>
          {/* The slide's own background, else the deck's, under every box. */}
          <ShaderBackground
            settings={background.settings}
            shader={background.shader}
          />
          {renderableBoxes.map((box) =>
            renderCanvasBox({
              box,
              deckId,
              imageBoxUrls,
              sectionById,
              slideIndex,
              slideCount: deck.slides.length,
              uploadedWidgets,
              widgetBoxNames,
            })
          )}
        </div>
      </SlideTransitionFrame>
    );
  }

  // ── Standard MDX mode (H2 sections as slides) ───────────────────────────
  const sections = parseMarkdownSections(deck.mdx);

  if (slideIndex < 0 || slideIndex >= sections.length) {
    notFound();
  }

  const source = sections[slideIndex].content;

  return (
    <SlideTransitionFrame page={page} transition={deck.transition}>
      <div className={PRESENT_FRAME_CLASSES} style={frameStyle}>
        <ShaderBackground settings={deck.shaderSettings} shader={deck.shader} />
        {/* Scrolls when a section is longer than the slide. */}
        <div className={`${SLIDE_MARKDOWN_LAYOUT_CLASSES} overflow-y-auto`}>
          <ClickSteppedMdx
            className={STANDARD_SLIDE_MARKDOWN_CLASSES}
            slideNumber={slideIndex + 1}
            source={source}
            typeset
            uploadedWidgets={uploadedWidgets}
          />
        </div>
      </div>
    </SlideTransitionFrame>
  );
}
