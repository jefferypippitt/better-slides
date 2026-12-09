"use client";

import { markdown } from "@codemirror/lang-markdown";
import { yamlFrontmatter, yamlLanguage } from "@codemirror/lang-yaml";
import {
  ensureSyntaxTree,
  HighlightStyle,
  syntaxHighlighting,
  syntaxTree,
} from "@codemirror/language";
import { EditorState, type Extension, Prec, RangeSet } from "@codemirror/state";
import {
  EditorView,
  GutterMarker,
  keymap,
  lineNumberMarkers,
} from "@codemirror/view";
import { highlightTree, tags as t } from "@lezer/highlight";
import CodeMirror from "@uiw/react-codemirror";
import { useTheme } from "next-themes";
import { useMemo } from "react";
import { buildStarterDeck, fillStarterDeck } from "@/lib/starter-deck";

/**
 * Colours from the Vercel VS Code theme
 * (github.com/aurorascharff/vercel-vscode-docs-theme), mapped onto
 * CodeMirror's markdown, YAML and HTML tags.
 */
interface VercelColors {
  /** Purple: headings and HTML attribute names. */
  accent: string;
  /** Blue: inline and fenced code, and code-block languages. */
  code: string;
  cursor: string;
  /** Green: links, URLs, front-matter values and HTML tags. */
  green: string;
  /** Grey: markdown marks (#, **, -, `), `---` fences, quotes, comments. */
  muted: string;
  /** Pink: bold text and front-matter keys. */
  pink: string;
  selection: string;
  text: string;
}

const VERCEL_DARK: VercelColors = {
  text: "#eeeeee",
  muted: "#a0a0a0",
  accent: "#c473fc",
  pink: "#ff4d8d",
  green: "#00c45c",
  code: "#47a8ff",
  cursor: "#eeeeee",
  selection: "#1f3e70",
};

// Vercel Light's pink (#d6336c) and blue (#0070f3) are tuned for pure white;
// these are a shade deeper so they still reach 4.5:1 on --editor-surface.
const VERCEL_LIGHT: VercelColors = {
  text: "#171717",
  muted: "#6b7280",
  accent: "#7c3aed",
  pink: "#d02f66",
  green: "#067a3d",
  code: "#006be8",
  cursor: "#171717",
  selection: "#d1e5ff",
};

function markdownHighlightStyle(c: VercelColors): HighlightStyle {
  return HighlightStyle.define([
    { tag: t.heading, color: c.accent, fontWeight: "bold" },
    { tag: t.strong, color: c.pink, fontWeight: "bold" },
    { tag: t.emphasis, fontStyle: "italic" },
    { tag: t.strikethrough, textDecoration: "line-through" },
    { tag: [t.link, t.string], color: c.green },
    { tag: t.url, color: c.green, textDecoration: "underline" },
    { tag: [t.monospace, t.labelName], color: c.code },
    { tag: t.quote, color: c.muted, fontStyle: "italic" },
    { tag: [t.tagName, t.angleBracket, t.attributeValue], color: c.green },
    { tag: t.attributeName, color: c.accent },
    { tag: t.invalid, color: "#ff0000" },
    // Last, so marks inside headings, bold text and links stay grey.
    {
      tag: [
        t.processingInstruction,
        t.contentSeparator,
        t.meta,
        t.comment,
        t.separator,
      ],
      color: c.muted,
    },
  ]);
}

// Front matter only: YAML values are tagged `content`, the same tag as
// markdown paragraphs, so they are coloured inside the YAML block alone.
function frontmatterHighlightStyle(c: VercelColors): HighlightStyle {
  return HighlightStyle.define(
    [
      { tag: t.definition(t.propertyName), color: c.pink },
      { tag: [t.content, t.string], color: c.green },
      { tag: [t.separator, t.meta, t.lineComment], color: c.muted },
    ],
    { scope: yamlLanguage }
  );
}

// Backgrounds come from --editor-surface in globals.css (one tint lighter than
// the app's --background), shared with the slide previews.
function createModeTheme(
  c: VercelColors,
  dark: boolean,
  highlighters: readonly HighlightStyle[]
): Extension {
  return Prec.highest([
    EditorView.theme(
      {
        "&": { backgroundColor: "var(--editor-surface)", color: c.text },
        ".cm-scroller": { fontFamily: "var(--font-mono)" },
        ".cm-content": { caretColor: c.cursor },
        ".cm-cursor, .cm-dropCursor": { borderLeftColor: c.cursor },
        "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
          { backgroundColor: c.selection },
        ".cm-selectionMatch": { backgroundColor: `${c.selection}80` },
        ".cm-activeLine": { backgroundColor: "transparent" },
        ".cm-gutters": {
          backgroundColor: "var(--editor-surface)",
          color: "#a0a0a0",
          borderRight: "none",
        },
        ".cm-activeLineGutter": {
          backgroundColor: "var(--editor-surface-active)",
          color: c.text,
        },
        // The hint is highlighted like real content, faded so it reads as a hint.
        ".cm-placeholder": { color: c.text, opacity: "0.6" },
        // Line 1 holds the whole hint, so its active-line band would cover
        // every hint line; mark just the first number instead.
        ".cm-activeLineGutter:has(.cm-hintLineNumbers)": {
          backgroundColor: "transparent",
          color: "inherit",
        },
        ".cm-hintLineNumbers > :first-child": { color: c.text },
      },
      { dark }
    ),
    ...highlighters.map((style) => syntaxHighlighting(style)),
  ]);
}

// Parse the leading `---` block as YAML so the opening and closing
// fences highlight the same way instead of as a rule + setext heading.
const markdownWithFrontmatter = yamlFrontmatter({ content: markdown() });

// One instance per mode: the editor mounts their CSS classes, and the
// placeholder reuses the same classes.
const DARK_HIGHLIGHTERS = [
  frontmatterHighlightStyle(VERCEL_DARK),
  markdownHighlightStyle(VERCEL_DARK),
] as const;
const LIGHT_HIGHLIGHTERS = [
  frontmatterHighlightStyle(VERCEL_LIGHT),
  markdownHighlightStyle(VERCEL_LIGHT),
] as const;

// Long lines wrap at the editor edge instead of running off to the right.
const darkExtensions = [
  markdownWithFrontmatter,
  EditorView.lineWrapping,
  createModeTheme(VERCEL_DARK, true, DARK_HIGHLIGHTERS),
];
const lightExtensions = [
  markdownWithFrontmatter,
  EditorView.lineWrapping,
  createModeTheme(VERCEL_LIGHT, false, LIGHT_HIGHLIGHTERS),
];

const HINT_PARSE_TIMEOUT_MS = 50;

/**
 * The hint is drawn inside the empty document's single line, so the gutter
 * would show only "1". This marker takes that number's place and numbers
 * every hint line, as if the hint were real content.
 */
class HintLineNumbersMarker extends GutterMarker {
  readonly lineCount: number;

  constructor(lineCount: number) {
    super();
    this.lineCount = lineCount;
  }

  override eq(other: HintLineNumbersMarker): boolean {
    return other.lineCount === this.lineCount;
  }

  override toDOM(): Node {
    const root = document.createElement("div");
    root.className = "cm-hintLineNumbers";
    for (let lineNumber = 1; lineNumber <= this.lineCount; lineNumber++) {
      const row = document.createElement("div");
      row.textContent = String(lineNumber);
      root.append(row);
    }
    return root;
  }
}

/** Numbers the hint's lines in the gutter while the document is empty. */
function hintLineNumbers(lineCount: number): Extension {
  const marker = new HintLineNumbersMarker(lineCount);
  return lineNumberMarkers.compute(["doc"], (state) =>
    state.doc.length === 0 ? RangeSet.of(marker.range(0)) : RangeSet.empty
  );
}

/**
 * Markdown as a DOM element coloured by the editor's own highlighters, so
 * the placeholder looks like the content it stands in for. CodeMirror draws
 * a plain-string placeholder without any highlighting.
 */
function renderHighlightedHint(
  text: string,
  highlighters: readonly HighlightStyle[]
): HTMLElement {
  const state = EditorState.create({
    doc: text,
    extensions: [markdownWithFrontmatter],
  });
  const tree =
    ensureSyntaxTree(state, text.length, HINT_PARSE_TIMEOUT_MS) ??
    syntaxTree(state);
  const root = document.createElement("span");
  let pos = 0;
  highlightTree(tree, highlighters, (from, to, classes) => {
    if (from > pos) {
      root.append(text.slice(pos, from));
    }
    const span = document.createElement("span");
    span.className = classes;
    span.textContent = text.slice(from, to);
    root.append(span);
    pos = to;
  });
  if (pos < text.length) {
    root.append(text.slice(pos));
  }
  return root;
}

/**
 * Shown only while the deck is empty, never saved: the starter deck, then
 * how to use it. No line repeats another's words.
 */
function buildEmptyEditorHint(starter: string): string {
  return `${starter}

Press Tab to start from this, or pick a prebuilt deck from Templates.`;
}

/**
 * Tab in an empty deck writes the starter out, like accepting an
 * autocomplete, and leaves the cursor at its end. Anywhere else Tab indents
 * as usual.
 */
function fillStarterOnTab(starter: string): Extension {
  return Prec.highest(
    keymap.of([
      {
        key: "Tab",
        run: (view) => {
          const fill = fillStarterDeck(view.state, starter);
          if (!fill) {
            return false;
          }
          view.dispatch(fill);
          return true;
        },
      },
    ])
  );
}

interface MdxEditorProps {
  onChange: (value: string) => void;
  value: string;
}

export function MdxEditor({ value, onChange }: MdxEditorProps) {
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === "light";
  // Today's date, fixed for as long as the editor is open.
  const starterDeck = useMemo(() => buildStarterDeck(new Date()), []);
  const emptyEditorHintText = useMemo(
    () => buildEmptyEditorHint(starterDeck),
    [starterDeck]
  );
  const emptyEditorHint = useMemo(
    () =>
      renderHighlightedHint(
        emptyEditorHintText,
        isLight ? LIGHT_HIGHLIGHTERS : DARK_HIGHLIGHTERS
      ),
    [emptyEditorHintText, isLight]
  );
  const extensions = useMemo(
    () => [
      ...(isLight ? lightExtensions : darkExtensions),
      hintLineNumbers(emptyEditorHintText.split("\n").length),
      fillStarterOnTab(starterDeck),
    ],
    [emptyEditorHintText, isLight, starterDeck]
  );

  return (
    <CodeMirror
      basicSetup={{
        lineNumbers: true,
        foldGutter: false,
        dropCursor: false,
        allowMultipleSelections: false,
        indentOnInput: true,
      }}
      className="h-full overflow-auto text-sm"
      extensions={extensions}
      height="100%"
      onChange={onChange}
      placeholder={emptyEditorHint}
      theme="none"
      value={value}
    />
  );
}
