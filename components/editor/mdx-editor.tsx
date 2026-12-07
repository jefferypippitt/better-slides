"use client";

import { markdown } from "@codemirror/lang-markdown";
import { yamlFrontmatter } from "@codemirror/lang-yaml";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { type Extension, Prec } from "@codemirror/state";
import { oneDark } from "@codemirror/theme-one-dark";
import { EditorView } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import CodeMirror from "@uiw/react-codemirror";
import { useTheme } from "next-themes";
import { useMemo } from "react";

interface ModeColors {
  activeLineGutter: string;
  background: string;
  frontmatterFence: string;
  text: string;
}

// Backgrounds come from --editor-surface in globals.css (one tint lighter than
// the app's --background), shared with the slide previews. Fences use
// oneDark's green ("sage") to match other markdown marks.
const DARK_COLORS: ModeColors = {
  background: "var(--editor-surface)",
  activeLineGutter: "var(--editor-surface-active)",
  frontmatterFence: "#98c379",
  text: "#abb2bf",
};

const LIGHT_COLORS: ModeColors = {
  background: "var(--editor-surface)",
  activeLineGutter: "var(--editor-surface-active)",
  frontmatterFence: "#3d7d2c",
  text: "#2a2f37",
};

// oneDark's syntax colours, deepened to read on a light background
// (each at least 4.5:1 against LIGHT_COLORS.background).
const oneLight = {
  peach: "#c2414b", // oneDark coral #e06c75
  green: "#3d7d2c", // oneDark sage #98c379
  amber: "#a65a12", // oneDark whiskey #d19a66
  gold: "#8a6400", // oneDark chalky #e5c07b
  blue: "#2c69c7", // oneDark malibu #61afef
  violet: "#9333b0", // oneDark violet #c678dd
  cyan: "#0b7285", // oneDark cyan #56b6c2
  stone: "#6b7280", // oneDark stone #7d8799
  invalid: "#d10000",
};

// Same tag-to-colour mapping as oneDark's highlight style.
const oneLightHighlightStyle = HighlightStyle.define([
  { tag: t.keyword, color: oneLight.violet },
  {
    tag: [t.name, t.deleted, t.character, t.propertyName, t.macroName],
    color: oneLight.peach,
  },
  { tag: [t.function(t.variableName), t.labelName], color: oneLight.blue },
  {
    tag: [t.color, t.constant(t.name), t.standard(t.name)],
    color: oneLight.amber,
  },
  { tag: [t.definition(t.name), t.separator], color: LIGHT_COLORS.text },
  {
    tag: [
      t.typeName,
      t.className,
      t.number,
      t.changed,
      t.annotation,
      t.modifier,
      t.self,
      t.namespace,
    ],
    color: oneLight.gold,
  },
  {
    tag: [
      t.operator,
      t.operatorKeyword,
      t.url,
      t.escape,
      t.regexp,
      t.link,
      t.special(t.string),
    ],
    color: oneLight.cyan,
  },
  { tag: [t.meta, t.comment], color: oneLight.stone },
  { tag: t.strong, fontWeight: "bold" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: t.link, color: oneLight.stone, textDecoration: "underline" },
  { tag: t.heading, fontWeight: "bold", color: oneLight.peach },
  { tag: [t.atom, t.bool, t.special(t.variableName)], color: oneLight.amber },
  {
    tag: [t.processingInstruction, t.string, t.inserted],
    color: oneLight.green,
  },
  { tag: t.invalid, color: oneLight.invalid },
]);

// Mono font, background and green frontmatter `---` fences, layered over the
// base theme for each mode.
function createModeOverrides(colors: ModeColors, dark: boolean): Extension {
  return Prec.highest([
    EditorView.theme(
      {
        "&": { backgroundColor: colors.background, color: colors.text },
        ".cm-scroller": { fontFamily: "var(--font-mono)" },
        ".cm-gutters": {
          backgroundColor: colors.background,
          borderRight: "none",
        },
        ".cm-activeLineGutter": { backgroundColor: colors.activeLineGutter },
      },
      { dark }
    ),
    syntaxHighlighting(
      HighlightStyle.define([{ tag: t.meta, color: colors.frontmatterFence }])
    ),
  ]);
}

// Parse the leading `---` block as YAML so the opening and closing
// fences highlight the same way instead of as a rule + setext heading.
const markdownWithFrontmatter = yamlFrontmatter({ content: markdown() });

// Long lines wrap at the editor edge instead of running off to the right.
const darkExtensions = [
  markdownWithFrontmatter,
  EditorView.lineWrapping,
  createModeOverrides(DARK_COLORS, true),
];
const lightExtensions = [
  markdownWithFrontmatter,
  EditorView.lineWrapping,
  syntaxHighlighting(oneLightHighlightStyle),
  createModeOverrides(LIGHT_COLORS, false),
];

const LONG_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  month: "long",
  day: "numeric",
  year: "numeric",
};

/** YYYY-MM-DD in local time (toISOString would use UTC). */
function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Shown only while the deck is empty, never saved. Laid out like the Blog
 * template (front matter, title, date) so an empty deck shows the shape of
 * one, how markdown turns into slides, and where the ready-made decks are.
 */
function buildEmptyEditorHint(today: Date): string {
  return `---
title: My Deck
description: One line about what this deck covers.
date: ${toIsoDate(today)}
# Slides skip everything between these lines.
---

# My Deck

One line about what this deck covers.

*${today.toLocaleDateString("en-US", LONG_DATE_FORMAT)}*

Start typing to replace this. Each heading (# to ####) starts a new slide.

## Next slide

- Write a few slides, then open **Layout** to arrange them.
- Not sure where to start? Open **Templates** in the sidebar.`;
}

interface MdxEditorProps {
  onChange: (value: string) => void;
  value: string;
}

export function MdxEditor({ value, onChange }: MdxEditorProps) {
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === "light";
  // Today's date, fixed for as long as the editor is open.
  const emptyEditorHint = useMemo(() => buildEmptyEditorHint(new Date()), []);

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
      extensions={isLight ? lightExtensions : darkExtensions}
      height="100%"
      onChange={onChange}
      placeholder={emptyEditorHint}
      theme={isLight ? "light" : oneDark}
      value={value}
    />
  );
}
