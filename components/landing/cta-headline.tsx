"use client";

import { Smiley } from "@phosphor-icons/react";
import { motion, useAnimate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import CtaEmojiDialog from "./cta-emoji-dialog";

const BASE_WORD = "Present";

interface HeadlineEdit {
  emoji: string;
  /** What the cursor types into the emoji search box. */
  query: string;
  /** Search results shown in the dialog; the first one gets picked. */
  results: readonly string[];
  word: string;
}

/** Played each time the slide comes into view: "Present" → "Pitch 🚀". */
const EDIT: HeadlineEdit = {
  word: "Pitch",
  query: "rocket",
  emoji: "🚀",
  results: ["🚀", "🛸", "🛰️"],
};

// Timing (ms). Starts after the landing-scroll entrance animation settles.
const START_DELAY = 900;
const SELECT_PAUSE = 450;
const DOUBLE_CLICK_GAP = 120;
const BEFORE_TYPING_PAUSE = 350;
const TYPE_DELAY_MIN = 70;
const TYPE_DELAY_JITTER = 70;
const AFTER_TYPING_PAUSE = 450;
const DIALOG_OPEN_PAUSE = 350;
const SEARCH_RESULTS_PAUSE = 400;
const HOVER_PAUSE = 300;
const EMOJI_POP_PAUSE = 600;
const EXIT_PAUSE = 300;
const CURSOR_FADE_SECONDS = 0.3;

// Cursor geometry, in px or fractions of the target element.
const START_OFFSET = { x: 150, y: 120 };
const TYPING_NUDGE = { x: 22, y: 26 };
const WORD_AIM = { x: 0.55, y: 0.62 };
const CENTER_AIM = { x: 0.5, y: 0.55 };
const SEARCH_AIM = { x: 0.35, y: 0.55 };
// Empty canvas above the heading, clicked to deselect the text box.
const BLANK_AIM = { x: 0.3, y: 0 };
const BLANK_NUDGE = { x: 0, y: -70 };

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

const typingDelay = () => TYPE_DELAY_MIN + Math.random() * TYPE_DELAY_JITTER;

function CursorArrow() {
  return (
    <svg
      aria-hidden="true"
      className="absolute -top-[3px] -left-[5px] drop-shadow-sm"
      fill="none"
      height="24"
      viewBox="0 0 24 24"
      width="24"
    >
      <path
        className="fill-foreground stroke-background"
        d="M5.5 3.2v16.6l4.6-4.4 2.9 6.6 2.6-1.1-2.9-6.5h6.4z"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

const HANDLE_POSITIONS = [
  "-top-1 -left-1",
  "-top-1 -right-1",
  "-bottom-1 -left-1",
  "-right-1 -bottom-1",
] as const;

interface CtaHeadlineProps {
  className?: string;
}

/**
 * "Ready to Present" heading that, once the slide scrolls into view, gets
 * edited by an animated cursor like a text box in the editor: "Present" is
 * retyped as "Pitch" and a 🚀 is added through a replica of the editor's
 * emoji dialog. Screen readers and SEO always get the static text.
 */
export default function CtaHeadline({ className }: CtaHeadlineProps) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const cursorRef = useRef<HTMLSpanElement>(null);
  const wordRef = useRef<HTMLSpanElement>(null);
  const emojiButtonRef = useRef<HTMLSpanElement>(null);
  const searchRef = useRef<HTMLSpanElement>(null);
  const targetEmojiRef = useRef<HTMLSpanElement>(null);
  const runIdRef = useRef(0);

  const inView = useInView(scope, { amount: 0.6 });
  const reduceMotion = useReducedMotion();

  const [word, setWord] = useState(BASE_WORD);
  const [emoji, setEmoji] = useState<string | null>(null);
  const [boxVisible, setBoxVisible] = useState(false);
  const [wordSelected, setWordSelected] = useState(false);
  const [caretVisible, setCaretVisible] = useState(false);
  const [clickKey, setClickKey] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchCaret, setSearchCaret] = useState(false);
  const [activeEmoji, setActiveEmoji] = useState<string | null>(null);
  const [results, setResults] = useState<readonly string[]>([]);

  useEffect(() => {
    if (!inView || reduceMotion) {
      return;
    }
    runIdRef.current += 1;
    const runId = runIdRef.current;
    const isActive = () => runIdRef.current === runId;

    const anchorOf = (
      element: HTMLElement | null,
      aim: { x: number; y: number }
    ) => {
      const wrap = scope.current?.getBoundingClientRect();
      const rect = element?.getBoundingClientRect();
      if (!(wrap && rect)) {
        return { x: 0, y: 0 };
      }
      return {
        x: rect.left - wrap.left + rect.width * aim.x,
        y: rect.top - wrap.top + rect.height * aim.y,
      };
    };

    const moveCursor = async (
      target: { x: number; y: number },
      duration: number,
      opacity = 1
    ) => {
      if (!cursorRef.current) {
        return;
      }
      await animate(
        cursorRef.current,
        { x: target.x, y: target.y, opacity },
        { duration, ease: [0.45, 0, 0.2, 1] }
      );
    };

    const offset = (
      point: { x: number; y: number },
      delta: { x: number; y: number }
    ) => ({ x: point.x + delta.x, y: point.y + delta.y });

    const click = async () => {
      if (!cursorRef.current) {
        return;
      }
      setClickKey((key) => key + 1);
      await animate(
        cursorRef.current,
        { scale: [1, 0.82, 1] },
        { duration: 0.16 }
      );
    };

    const typeInto = async (
      text: string,
      onType: (partial: string) => void
    ) => {
      for (let i = 1; i <= text.length; i += 1) {
        if (!isActive()) {
          return;
        }
        onType(text.slice(0, i));
        await sleep(typingDelay());
      }
    };

    /** Click the text box, select the word, and retype it. */
    const editWord = async (edit: HeadlineEdit) => {
      const start = anchorOf(wordRef.current, WORD_AIM);
      await moveCursor(offset(start, START_OFFSET), 0, 0);
      await moveCursor(start, 0.9);
      if (!isActive()) {
        return;
      }

      await click();
      setBoxVisible(true);
      await sleep(SELECT_PAUSE);
      if (!isActive()) {
        return;
      }

      await click();
      await sleep(DOUBLE_CLICK_GAP);
      await click();
      setWordSelected(true);
      await sleep(BEFORE_TYPING_PAUSE);
      if (!isActive()) {
        return;
      }

      await moveCursor(
        offset(anchorOf(wordRef.current, WORD_AIM), TYPING_NUDGE),
        0.25
      );
      setWordSelected(false);
      setEmoji(null);
      setCaretVisible(true);
      await typeInto(edit.word, setWord);
      await sleep(AFTER_TYPING_PAUSE);
      setCaretVisible(false);
    };

    /** Open the emoji dialog, search, and pick the first result. */
    const addEmoji = async (edit: HeadlineEdit) => {
      await moveCursor(anchorOf(emojiButtonRef.current, CENTER_AIM), 0.6);
      if (!isActive()) {
        return;
      }
      await click();
      setQuery("");
      setResults(edit.results);
      setDialogOpen(true);
      await sleep(DIALOG_OPEN_PAUSE);
      if (!isActive()) {
        return;
      }

      await moveCursor(anchorOf(searchRef.current, SEARCH_AIM), 0.55);
      await click();
      setSearchCaret(true);
      await typeInto(edit.query, setQuery);
      await sleep(SEARCH_RESULTS_PAUSE);
      if (!isActive()) {
        return;
      }

      await moveCursor(anchorOf(targetEmojiRef.current, CENTER_AIM), 0.45);
      setActiveEmoji(edit.emoji);
      await sleep(HOVER_PAUSE);
      if (!isActive()) {
        return;
      }
      await click();
      setDialogOpen(false);
      setSearchCaret(false);
      setActiveEmoji(null);
      setEmoji(edit.emoji);
      await sleep(EMOJI_POP_PAUSE);
    };

    const play = async () => {
      // Start every visit from the original heading.
      setWord(BASE_WORD);
      setEmoji(null);
      await sleep(START_DELAY);
      if (!isActive()) {
        return;
      }

      await editWord(EDIT);
      if (!isActive()) {
        return;
      }
      await addEmoji(EDIT);
      if (!isActive()) {
        return;
      }

      // Click the empty canvas to deselect the text box, then the pointer goes away.
      const blankSpot = offset(anchorOf(scope.current, BLANK_AIM), BLANK_NUDGE);
      await moveCursor(blankSpot, 0.7);
      if (!isActive()) {
        return;
      }
      await click();
      setBoxVisible(false);
      await sleep(EXIT_PAUSE);
      if (isActive() && cursorRef.current) {
        await animate(
          cursorRef.current,
          { opacity: 0 },
          { duration: CURSOR_FADE_SECONDS }
        );
      }
    };

    play();

    return () => {
      // Leaving view (or unmounting) cancels the run and clears edit chrome.
      runIdRef.current += 1;
      setBoxVisible(false);
      setWordSelected(false);
      setCaretVisible(false);
      setDialogOpen(false);
      setSearchCaret(false);
      setActiveEmoji(null);
      if (cursorRef.current) {
        animate(cursorRef.current, { opacity: 0 }, { duration: 0.2 });
      }
    };
  }, [inView, reduceMotion, animate, scope]);

  return (
    <h2 className={className}>
      <span className="sr-only">Ready to {BASE_WORD}</span>
      <span aria-hidden="true" className="relative inline-block" ref={scope}>
        {/* Editor-style text box selection */}
        <motion.span
          animate={{
            opacity: boxVisible ? 1 : 0,
            scale: boxVisible ? 1 : 0.98,
          }}
          className="pointer-events-none absolute -inset-x-4 -inset-y-2 border border-foreground/60 border-dashed"
          initial={false}
          transition={{ duration: 0.18 }}
        >
          {HANDLE_POSITIONS.map((position) => (
            <span
              className={`absolute size-2 rounded-[1px] border-[1.5px] border-blue-500 bg-white dark:bg-neutral-700 ${position}`}
              key={position}
            />
          ))}
          {/* Element toolbar button that opens the emoji dialog */}
          <span
            className="absolute -top-3 -right-11 flex size-7 items-center justify-center rounded-md border border-border bg-background text-muted-foreground shadow-sm"
            ref={emojiButtonRef}
          >
            <Smiley size={16} />
          </span>
        </motion.span>

        <span className="relative">
          Ready to{" "}
          <span
            className={`relative rounded-[2px] transition-colors duration-100 ${
              wordSelected ? "bg-foreground/15" : ""
            }`}
            ref={wordRef}
          >
            {word}
            {emoji && (
              <motion.span
                animate={{ scale: 1, opacity: 1 }}
                className="ml-[0.2em] inline-block"
                initial={{ scale: 0, opacity: 0 }}
                key={emoji}
                transition={{ type: "spring", stiffness: 420, damping: 18 }}
              >
                {emoji}
              </motion.span>
            )}
            {caretVisible && (
              <motion.span
                animate={{ opacity: [1, 1, 0, 0] }}
                className="absolute top-[0.12em] -right-[0.08em] bottom-[0.12em] w-[2px] bg-foreground"
                transition={{
                  duration: 1,
                  repeat: Number.POSITIVE_INFINITY,
                  times: [0, 0.5, 0.5, 1],
                }}
              />
            )}
          </span>
        </span>

        <CtaEmojiDialog
          activeEmoji={activeEmoji}
          open={dialogOpen}
          query={query}
          results={results}
          searchCaret={searchCaret}
          searchRef={searchRef}
          targetRef={targetEmojiRef}
        />

        {/* Animated pointer; its origin is the arrow tip. */}
        <motion.span
          className="pointer-events-none absolute top-0 left-0 z-30"
          initial={{ opacity: 0 }}
          ref={cursorRef}
        >
          <CursorArrow />
          {clickKey > 0 && (
            <motion.span
              animate={{ opacity: 0, scale: 1 }}
              className="absolute -top-3 -left-3 size-6 rounded-full border border-foreground/50"
              initial={{ opacity: 0.6, scale: 0.2 }}
              key={clickKey}
              transition={{ duration: 0.4, ease: "easeOut" }}
            />
          )}
        </motion.span>
      </span>
    </h2>
  );
}
