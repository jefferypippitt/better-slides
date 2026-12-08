"use client";

import LandingMdxEditor, { type MdxDoc } from "./landing-mdx-editor";

interface PresentationSection {
  readonly body: string;
  readonly id: string;
  readonly title: string;
}

interface PresentationCanvasProps {
  /** Clicking a section shows its slide in the live editor. */
  readonly onSelectSection: (index: number) => void;
  readonly sections: readonly PresentationSection[];
}

const selectSectionLabel = (label: string) =>
  `Show the ${label} slide in the live editor`;

/** File metadata. Shown in the editor, but never rendered as a slide. */
const FRONTMATTER = [
  "---",
  "title: My Presentation",
  "description: A markdown deck.",
  "date: 2026-12-08",
  "---",
  "",
] as const;

function toDoc(sections: readonly PresentationSection[]): MdxDoc {
  return {
    frontmatter: FRONTMATTER,
    sections: sections.map((section, index) => ({
      id: section.id,
      label: section.title,
      lead: index === 0 ? [] : [""],
      lines: section.body.split("\n"),
    })),
  };
}

/**
 * presentation.mdx: the same editor as the hero, showing the sections that
 * "organize your slides" lists.
 */
export default function PresentationCanvas({
  onSelectSection,
  sections,
}: PresentationCanvasProps) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <p className="text-center font-mono font-semibold text-[12px] text-muted-foreground tracking-[0.12em]">
        presentation.mdx
      </p>
      <LandingMdxEditor
        centered
        className="min-h-0 flex-1"
        doc={toDoc(sections)}
        onSelect={onSelectSection}
        selectLabel={selectSectionLabel}
      />
    </div>
  );
}
