"use client";

import {
  ArrowBendDownRight,
  CodeBlock,
  PresentationChart,
} from "@phosphor-icons/react";

import { ThemeToggle } from "@/components/theme-toggle";
import { SLIDE_MARKDOWN_LAYOUT_CLASSES } from "@/lib/deck-typeset";
import {
  SLIDE_FRAME_CLASSES,
  SLIDE_FRAME_STYLE,
  SLIDE_MARKDOWN_CLASSES,
} from "./hero-demo/hero-presentation";
import LandingMdxEditor, { type MdxDoc } from "./landing-mdx-editor";
import SlideBar from "./slide-bar";

/** product-review.mdx: one slide. The editor and the preview both read this. */
const REVIEW = {
  title: "Product Design Review",
  description: "Where the slide workflow stands before launch.",
  date: "2026-12-08",
  summary: "One file holds the outline, the notes and the live demos.",
  goalsLabel: "Goals",
  goals: [
    "Keep slide writing in markdown",
    "Embed React where interaction matters",
    "Present straight from the same file",
  ],
} as const;

/** A single heading, so the app renders it as one slide. */
const REVIEW_DOC: MdxDoc = {
  frontmatter: [
    "---",
    `title: ${REVIEW.title}`,
    `description: ${REVIEW.description}`,
    `date: ${REVIEW.date}`,
    "---",
    "",
  ],
  sections: [
    {
      id: "review",
      label: REVIEW.title,
      lead: [],
      lines: [
        `# ${REVIEW.title}`,
        "",
        REVIEW.summary,
        "",
        `**${REVIEW.goalsLabel}**`,
        ...REVIEW.goals.map((goal) => `- ${goal}`),
        "",
        "<ThemeToggle />",
      ],
    },
  ],
};

export default function WorkflowSlide() {
  return (
    <section className="landing-section sticky top-0 z-4 flex h-svh flex-col overflow-hidden border-border border-b bg-background">
      <SlideBar left="04 / 07" right="WORKFLOW" />

      <div className="relative flex flex-1 flex-col lg:flex-row">
        <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col lg:flex-row">
          {/* Left: content */}
          <div className="flex flex-1 items-center justify-center border-border border-b p-6 sm:p-8 lg:justify-end lg:border-b-0 lg:p-12 lg:pr-8">
            <div className="flex flex-col items-start gap-7">
              <h2 className="font-semibold text-[clamp(2.25rem,4.6vw,3.75rem)] leading-[1.08] tracking-[-0.025em]">
                Write once.
                <br />
                <span className="opacity-35">Present everywhere.</span>
              </h2>

              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <CodeBlock
                    className="mt-0.5 shrink-0 text-foreground/75"
                    size={16}
                  />
                  <p className="text-base text-muted-foreground leading-relaxed">
                    Write in Markdown and embed React components wherever you
                    need them.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <ArrowBendDownRight
                    className="mt-0.5 shrink-0 text-foreground/75"
                    size={16}
                  />
                  <p className="text-base text-muted-foreground leading-relaxed">
                    We take it from there and turn your content into slides
                    right away.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <PresentationChart
                    className="mt-0.5 shrink-0 text-foreground/75"
                    size={16}
                  />
                  <p className="text-base text-muted-foreground leading-relaxed">
                    Go fullscreen when you're ready. Notes and controls stay
                    with you.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile: simple step list */}
          <div className="flex flex-col gap-3 border-border border-t p-6 sm:hidden">
            {[
              "Write in Markdown and embed React components wherever you need them.",
              "We take it from there and turn your content into slides right away.",
              "Go fullscreen when you're ready. Notes and controls stay right there.",
            ].map((step, i) => (
              <div className="flex items-start gap-3" key={step}>
                <span className="mt-0.5 shrink-0 font-mono text-[11px] text-muted-foreground/50">
                  0{i + 1}
                </span>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {step}
                </p>
              </div>
            ))}
          </div>

          {/* Right: canvases - vertically stacked */}
          <div className="hidden w-full grid-rows-2 gap-4 sm:grid sm:h-72 sm:p-6 md:h-80 md:p-8 lg:h-auto lg:flex-1 lg:gap-6 lg:p-12 lg:pl-8">
            {/* Editor canvas: same editor as the hero */}
            <LandingMdxEditor centered className="min-h-0" doc={REVIEW_DOC} />

            {/* Preview: one slide card, like the hero's */}
            <div
              className={`${SLIDE_FRAME_CLASSES} min-h-0`}
              style={SLIDE_FRAME_STYLE}
            >
              <div className="absolute top-[3cqw] right-[3cqw] z-1">
                <ThemeToggle />
              </div>
              <div className={SLIDE_MARKDOWN_LAYOUT_CLASSES}>
                <div className={SLIDE_MARKDOWN_CLASSES}>
                  <h1>{REVIEW.title}</h1>
                  <p>{REVIEW.summary}</p>
                  <p>
                    <strong>{REVIEW.goalsLabel}</strong>
                  </p>
                  <ul>
                    {REVIEW.goals.map((goal) => (
                      <li key={goal}>{goal}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
        {/* end unified container */}
      </div>

      <SlideBar left="" position="bottom" right="" />
    </section>
  );
}
