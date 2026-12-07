"use client";

import { ArrowRightIcon, PuzzlePieceIcon } from "@phosphor-icons/react";
import { createContext, use } from "react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

interface MissingWidgetContextValue {
  /** Takes the user to where the widget can be uploaded. */
  onResolve?: (componentName: string) => void;
}

/**
 * Lets a surface (like the editor's Preview tab) give missing-widget
 * placeholders an action. Without a provider they only explain what's missing.
 */
export const MissingWidgetContext = createContext<MissingWidgetContextValue>(
  {}
);

interface MissingWidgetProps {
  componentName: string;
}

/**
 * Shown where the markdown uses a component, like `<Chart />`, that has not
 * been uploaded. It renders in place of the tag, so only the section that
 * uses it shows it.
 */
export function MissingWidget({ componentName }: MissingWidgetProps) {
  const { onResolve } = use(MissingWidgetContext);

  return (
    <Empty className="not-typeset gap-3 border border-muted-foreground/30 p-4">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <PuzzlePieceIcon />
        </EmptyMedia>
        <EmptyTitle className="text-sm">
          <code>{`<${componentName} />`}</code> needs its widget
        </EmptyTitle>
        <EmptyDescription className="text-xs">
          Upload <code>{componentName}.tsx</code> and it appears here.
        </EmptyDescription>
      </EmptyHeader>
      {onResolve && (
        <EmptyContent>
          <Button
            onClick={() => onResolve(componentName)}
            size="sm"
            variant="outline"
          >
            Go to slide &amp; upload
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </EmptyContent>
      )}
    </Empty>
  );
}
