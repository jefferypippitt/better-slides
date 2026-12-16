"use client";

import { ClientMdxRenderer } from "@/components/mdx/client-mdx-renderer";
import type { UploadedDeckWidget } from "@/components/mdx/component-registry";
import { MissingWidgetContext } from "@/components/mdx/missing-widget";
import { joinClickSteps } from "@/lib/click-steps";
import {
  type DeckTypography,
  getDeckTypographyStyle,
  SLIDE_MARKDOWN_BODY_CLASSES,
  SLIDE_TEXT_STYLE_CLASSES,
} from "@/lib/deck-typeset";
import {
  getSectionBody,
  hasSectionHeading,
  type MarkdownSection,
} from "@/lib/sections";

interface MarkdownPreviewProps {
  /**
   * A section uses a widget that is not uploaded yet: take the user to that
   * section's slide to upload it.
   */
  onResolveMissingWidget?: (
    section: MarkdownSection,
    componentName: string
  ) => void;
  sections: MarkdownSection[];
  /** The deck's typography, including any hover preview from the panel. */
  typography: DeckTypography;
  uploadedWidgets?: UploadedDeckWidget[];
}

/** Section ids repeat when two headings match, so number the repeats. */
function withUniqueKeys(
  sections: MarkdownSection[]
): { key: string; section: MarkdownSection }[] {
  const seen = new Map<string, number>();
  return sections.map((section) => {
    const count = seen.get(section.id) ?? 0;
    seen.set(section.id, count + 1);
    return {
      key: count === 0 ? section.id : `${section.id}~${count}`,
      section,
    };
  });
}

/**
 * Each markdown section as a 16:9 slide card, styled with the deck's
 * typography the same way the canvas and present mode style a section box,
 * so font, size and rhythm changes can be judged while writing.
 */
export function MarkdownPreview({
  onResolveMissingWidget,
  sections,
  typography,
  uploadedWidgets,
}: MarkdownPreviewProps) {
  if (sections.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground text-sm">
        Nothing to preview yet. Write some markdown in the Text tab.
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-editor-surface">
      <div
        className="mx-auto flex max-w-3xl flex-col gap-6 p-6"
        style={getDeckTypographyStyle(typography)}
      >
        {withUniqueKeys(sections).map(({ key, section }, index) => {
          const body = joinClickSteps(getSectionBody(section));
          return (
            <figure className="flex flex-col gap-1.5" key={key}>
              <article
                aria-label={`Section ${index + 1}: ${section.heading}`}
                className="@container relative aspect-video overflow-hidden rounded-lg border bg-editor-surface shadow-sm"
              >
                <div className="flex h-full flex-col gap-(--slide-flow) overflow-hidden p-[5cqw]">
                  {hasSectionHeading(section) && (
                    <h2
                      className={`wrap-break-word ${SLIDE_TEXT_STYLE_CLASSES.subtitle}`}
                    >
                      {section.heading}
                    </h2>
                  )}
                  {body && (
                    <MissingWidgetContext
                      value={{
                        onResolve: onResolveMissingWidget
                          ? (componentName) =>
                              onResolveMissingWidget(section, componentName)
                          : undefined,
                      }}
                    >
                      <ClientMdxRenderer
                        className={SLIDE_MARKDOWN_BODY_CLASSES}
                        source={body}
                        typeset
                        uploadedWidgets={uploadedWidgets}
                      />
                    </MissingWidgetContext>
                  )}
                </div>
              </article>
              <figcaption className="px-0.5 font-medium text-[10px] text-muted-foreground tabular-nums">
                {index + 1}
              </figcaption>
            </figure>
          );
        })}
      </div>
    </div>
  );
}
