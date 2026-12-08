import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * The landing page's MDX editor look, shared by every code mockup on the
 * page: the editor surface, the /write editor's Vercel syntax palette, and
 * quiet line numbers with no gutter border.
 */

/** The editor box: /write editor surface and border. */
export const MDX_EDITOR_SURFACE =
  "overflow-hidden border border-border bg-editor-surface font-mono text-foreground";

const FRONTMATTER_FIELD = /^([a-z]+):(.*)$/;
// A lone "#" counts too, so a heading being typed is coloured from its first key.
const HEADING = /^#{1,6}(?: |$)/;
const BULLET = /^(- )(.*)$/;
/** A whole line in bold, e.g. "**Goals**". */
const BOLD_LINE = /^\*\*.*\*\*$/;
const SEPARATOR = "---";

const ACCENT = "font-semibold text-[#7c3aed] dark:text-[#c473fc]";
const PINK = "text-[#d02f66] dark:text-[#ff4d8d]";
const GREEN = "text-[#067a3d] dark:text-[#00c45c]";
const MUTED = "text-muted-foreground";

interface MdxHighlightProps {
  /** Treat `key: value` lines as YAML frontmatter fields. */
  readonly inFrontmatter?: boolean;
  readonly text: string;
}

/** One line of MDX, coloured like the /write editor. Works on partial lines. */
export function MdxHighlight({
  inFrontmatter = false,
  text,
}: MdxHighlightProps) {
  if (text === SEPARATOR) {
    return <span className={MUTED}>{text}</span>;
  }

  const field = inFrontmatter ? FRONTMATTER_FIELD.exec(text) : null;
  if (field) {
    return (
      <>
        <span className={PINK}>{field[1]}</span>
        <span className={MUTED}>:</span>
        <span className={GREEN}>{field[2]}</span>
      </>
    );
  }

  if (BOLD_LINE.test(text)) {
    return <span className={cn(PINK, "font-semibold")}>{text}</span>;
  }

  if (HEADING.test(text)) {
    return <span className={ACCENT}>{text}</span>;
  }

  const bullet = BULLET.exec(text);
  if (bullet) {
    return (
      <>
        <span className={MUTED}>{bullet[1]}</span>
        {bullet[2]}
      </>
    );
  }

  if (text.startsWith("<")) {
    return <span className={GREEN}>{text}</span>;
  }

  return <>{text}</>;
}

interface MdxCodeLineProps {
  readonly children: ReactNode;
  readonly number: number;
}

/** A numbered editor line. Sizes follow the surrounding font size. */
export function MdxCodeLine({ children, number }: MdxCodeLineProps) {
  return (
    <span className="flex">
      <span
        aria-hidden="true"
        className="w-[3.25em] shrink-0 select-none pr-[1.1em] text-right text-muted-foreground/60 tabular-nums"
      >
        {number}
      </span>
      <span className="min-w-0 flex-1 whitespace-pre-wrap break-words pr-3">
        {children}
      </span>
    </span>
  );
}
