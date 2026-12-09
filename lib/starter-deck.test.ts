import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";

import { buildStarterDeck, fillStarterDeck, toIsoDate } from "./starter-deck";

const today = new Date(2026, 11, 8);
const starter = buildStarterDeck(today);

describe("starter deck", () => {
  it("dates the front matter with the local day", () => {
    expect(toIsoDate(today)).toBe("2026-12-08");
    expect(starter).toContain("date: 2026-12-08");
    expect(starter.startsWith("---\ntitle: My Deck")).toBe(true);
  });

  it("fills an empty deck and puts the cursor at the end", () => {
    const state = EditorState.create({ doc: "" });
    const spec = fillStarterDeck(state, starter);
    expect(spec).not.toBeNull();
    const next = state.update(spec ?? {}).state;
    expect(next.doc.toString()).toBe(starter);
    expect(next.selection.main.head).toBe(starter.length);
  });

  it("leaves a deck with text alone so Tab indents", () => {
    const state = EditorState.create({ doc: "# Hello" });
    expect(fillStarterDeck(state, starter)).toBeNull();
  });
});
