"use client";

import { motion } from "motion/react";
import type { Ref } from "react";

import { buttonVariants } from "@/components/ui/button";

/** Shown before anything is searched, like the picker's first category. */
const DEFAULT_EMOJIS = [
  "😀",
  "😃",
  "😄",
  "😁",
  "😆",
  "😅",
  "😂",
  "🙂",
  "😉",
  "😊",
  "😇",
  "🥰",
  "😍",
  "🤩",
  "😋",
  "😎",
  "🤓",
  "🧐",
  "🥳",
  "😌",
  "😴",
] as const;

interface CtaEmojiDialogProps {
  /** Emoji currently under the cursor (picker "data-active" state). */
  activeEmoji: string | null;
  open: boolean;
  query: string;
  /** Results to show once a search query is typed. */
  results: readonly string[];
  searchCaret: boolean;
  searchRef: Ref<HTMLSpanElement>;
  /** Attached to the first result so the cursor can aim at it. */
  targetRef: Ref<HTMLSpanElement>;
}

/**
 * Non-interactive replica of the editor's "Add emoji" dialog
 * (components/editor/sidebar/deck-sidebar-dialogs.tsx), used only for the
 * landing page animation. Rendered with spans because it lives inside an h2.
 */
export default function CtaEmojiDialog({
  activeEmoji,
  open,
  query,
  results,
  searchCaret,
  searchRef,
  targetRef,
}: CtaEmojiDialogProps) {
  const isSearching = query.length > 0;
  const emojis = isSearching ? results : DEFAULT_EMOJIS;

  return (
    <>
      {/* A popover beside the headline instead of a modal: no backdrop, nothing
          blurred, and it never takes clicks, so the CTA buttons stay usable
          while the animation plays off to the side. */}
      <motion.span
        animate={{ opacity: open ? 1 : 0, scale: open ? 1 : 0.95 }}
        className="pointer-events-none absolute top-full right-0 z-20 mt-4 grid w-[min(17rem,calc(100vw-2rem))] origin-top-left gap-4 rounded-xl bg-background p-4 text-left font-normal text-base leading-normal tracking-normal shadow-lg ring-1 ring-foreground/10 lg:right-auto lg:left-[calc(100%-3rem)] xl:top-[-0.75rem] xl:left-[calc(100%+3.5rem)] xl:mt-0"
        initial={false}
        transition={{ duration: 0.12 }}
      >
        <span className="grid gap-1.5">
          <span className="font-medium text-base">Add emoji</span>
          <span className="text-muted-foreground text-sm">
            Pick an emoji to insert on the active slide.
          </span>
        </span>

        <span className="isolate flex h-[200px] w-full min-w-0 flex-col overflow-hidden rounded border bg-background">
          <span
            className={`mx-2 mt-2 block rounded border bg-background px-2.5 py-1.5 text-sm ${
              searchCaret ? "ring-1 ring-ring" : ""
            }`}
            ref={searchRef}
          >
            {isSearching ? (
              <span>{query}</span>
            ) : (
              <span className="text-muted-foreground">Search emoji</span>
            )}
            {searchCaret && (
              <motion.span
                animate={{ opacity: [1, 1, 0, 0] }}
                className="ml-px inline-block h-[1em] w-px translate-y-[2px] bg-foreground"
                transition={{
                  duration: 1,
                  repeat: Number.POSITIVE_INFINITY,
                  times: [0, 0.5, 0.5, 1],
                }}
              />
            )}
          </span>

          <span className="mt-1 block flex-1">
            <span className="block bg-background px-3 pt-2 pb-1 font-medium text-[11px] text-muted-foreground uppercase tracking-wide">
              {isSearching ? "Results" : "Smileys & People"}
            </span>
            <span className="flex flex-wrap px-1.5">
              {emojis.map((emoji, index) => (
                <span
                  className={`flex size-8 items-center justify-center rounded text-lg ${
                    activeEmoji === emoji ? "bg-accent" : ""
                  }`}
                  key={emoji}
                  ref={isSearching && index === 0 ? targetRef : undefined}
                >
                  {emoji}
                </span>
              ))}
            </span>
          </span>
        </span>

        <span className="-mx-4 -mb-4 flex justify-end rounded-b-xl border-t bg-muted/50 p-4">
          <span className={buttonVariants({ variant: "outline" })}>Close</span>
        </span>
      </motion.span>
    </>
  );
}
