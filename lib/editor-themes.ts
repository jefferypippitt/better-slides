/**
 * Colour themes for the Write tab's markdown editor. Each theme is a pair of
 * palettes, one for dark mode and one for light, mapped onto CodeMirror's
 * markdown, YAML and HTML tags (see components/editor/mdx-editor.tsx). The
 * editor background is always --editor-surface, so every colour here must
 * reach 4.5:1 against it.
 */
export interface EditorColors {
  /** Headings and HTML attribute names. */
  accent: string;
  /** Inline and fenced code, and code-block languages. */
  code: string;
  cursor: string;
  /** Links, URLs, front-matter values and HTML tags. */
  green: string;
  /** Markdown marks (#, **, -, `), `---` fences, quotes, comments. */
  muted: string;
  /** Bold text and front-matter keys. */
  pink: string;
  selection: string;
  text: string;
}

export interface EditorTheme {
  dark: EditorColors;
  id: EditorThemeId;
  label: string;
  light: EditorColors;
}

export type EditorThemeId =
  | "vercel"
  | "ember"
  | "glacier"
  | "moss"
  | "dusk"
  | "ink"
  | "sakura"
  | "dune"
  | "neon"
  | "citrus";

/**
 * The original theme: colours from the Vercel VS Code theme
 * (github.com/aurorascharff/vercel-vscode-docs-theme).
 */
const VERCEL: EditorTheme = {
  id: "vercel",
  label: "Vercel",
  dark: {
    text: "#eeeeee",
    muted: "#a0a0a0",
    accent: "#c473fc",
    pink: "#ff4d8d",
    green: "#00c45c",
    code: "#47a8ff",
    cursor: "#eeeeee",
    selection: "#1f3e70",
  },
  // Vercel Light's pink (#d6336c) and blue (#0070f3) are tuned for pure
  // white; these are a shade deeper so they still reach 4.5:1 on
  // --editor-surface.
  light: {
    text: "#171717",
    muted: "#6b7280",
    accent: "#7c3aed",
    pink: "#d02f66",
    green: "#067a3d",
    code: "#006be8",
    cursor: "#171717",
    selection: "#d1e5ff",
  },
};

/** Warm and low-glare: amber headings, coral bold, gold links, teal code. */
const EMBER: EditorTheme = {
  id: "ember",
  label: "Ember",
  dark: {
    text: "#ece6df",
    muted: "#a39a90",
    accent: "#ffa657",
    pink: "#ff7b72",
    green: "#e3c26f",
    code: "#6fdcc0",
    cursor: "#ffa657",
    selection: "#4a3221",
  },
  light: {
    text: "#1f1a17",
    muted: "#6b625a",
    accent: "#b4470b",
    pink: "#c2264b",
    green: "#875f00",
    code: "#0b7a68",
    cursor: "#b4470b",
    selection: "#fde3c8",
  },
};

/** Cool and crisp: sky headings, periwinkle bold, aqua links, blue code. */
const GLACIER: EditorTheme = {
  id: "glacier",
  label: "Glacier",
  dark: {
    text: "#e2ecf3",
    muted: "#94a3b0",
    accent: "#7cc4ff",
    pink: "#a5b4fc",
    green: "#5eead4",
    code: "#93c5fd",
    cursor: "#7cc4ff",
    selection: "#1e3a52",
  },
  light: {
    text: "#0f1b26",
    muted: "#5b6b78",
    accent: "#0b62b0",
    pink: "#4f46c8",
    green: "#0a7466",
    code: "#1d5fa8",
    cursor: "#0b62b0",
    selection: "#d6ebfb",
  },
};

/** Earthy: leaf-green headings, honey bold, straw links, sage code. */
const MOSS: EditorTheme = {
  id: "moss",
  label: "Moss",
  dark: {
    text: "#e6eadf",
    muted: "#9aa392",
    accent: "#a3d977",
    pink: "#f0b86e",
    green: "#d4c483",
    code: "#8fcfb0",
    cursor: "#a3d977",
    selection: "#33402a",
  },
  light: {
    text: "#1a1f15",
    muted: "#626b58",
    accent: "#3f7a1c",
    pink: "#9a5800",
    green: "#6f6200",
    code: "#1f7556",
    cursor: "#3f7a1c",
    selection: "#e1edcf",
  },
};

/** Twilight: violet headings, rose bold, peach links, periwinkle code. */
const DUSK: EditorTheme = {
  id: "dusk",
  label: "Dusk",
  dark: {
    text: "#ebe5f2",
    muted: "#a198ad",
    accent: "#d6a4ff",
    pink: "#ff8fc8",
    green: "#ffc38a",
    code: "#9fb7ff",
    cursor: "#d6a4ff",
    selection: "#3d2c55",
  },
  light: {
    text: "#1d1726",
    muted: "#675f73",
    accent: "#7a2fc0",
    pink: "#b8237a",
    green: "#9a4b00",
    code: "#3b55c4",
    cursor: "#7a2fc0",
    selection: "#ecdcfb",
  },
};

/** Near-monochrome: weight and shade do the work, for writing without colour. */
const INK: EditorTheme = {
  id: "ink",
  label: "Ink",
  dark: {
    text: "#e8e8e8",
    muted: "#8f8f8f",
    accent: "#ffffff",
    pink: "#d4d4d4",
    green: "#bdbdbd",
    code: "#c9c9c9",
    cursor: "#ffffff",
    selection: "#3a3a3a",
  },
  light: {
    text: "#111111",
    muted: "#6a6a6a",
    accent: "#000000",
    pink: "#2e2e2e",
    green: "#454545",
    code: "#3a3a3a",
    cursor: "#000000",
    selection: "#e0e0e0",
  },
};

/** Soft and floral: blossom headings, coral bold, orchid links, lilac code. */
const SAKURA: EditorTheme = {
  id: "sakura",
  label: "Sakura",
  dark: {
    text: "#f2e6ea",
    muted: "#a8979d",
    accent: "#ff9ec4",
    pink: "#ffb3a7",
    green: "#f5c2e0",
    code: "#b9b0ff",
    cursor: "#ff9ec4",
    selection: "#4a2a38",
  },
  light: {
    text: "#24161b",
    muted: "#6e5d63",
    accent: "#b3256a",
    pink: "#b23a2e",
    green: "#9c2f7c",
    code: "#5340c4",
    cursor: "#b3256a",
    selection: "#fbdce9",
  },
};

/** Sun-baked: sand headings, terracotta bold, wheat links, oasis-teal code. */
const DUNE: EditorTheme = {
  id: "dune",
  label: "Dune",
  dark: {
    text: "#eee5d8",
    muted: "#a69a88",
    accent: "#e8a466",
    pink: "#e07a5f",
    green: "#d9c38f",
    code: "#8fc1b5",
    cursor: "#e8a466",
    selection: "#4a3826",
  },
  light: {
    text: "#221a10",
    muted: "#6b5f4e",
    accent: "#9c4f0e",
    pink: "#b0442a",
    green: "#7a5f00",
    code: "#1d6e60",
    cursor: "#9c4f0e",
    selection: "#f5e4cc",
  },
};

/** Electric: magenta headings, yellow bold, green links, cyan code. */
const NEON: EditorTheme = {
  id: "neon",
  label: "Neon",
  dark: {
    text: "#f0f0f5",
    muted: "#9a9aae",
    accent: "#ff3df5",
    pink: "#ffe14d",
    green: "#39ff88",
    code: "#3de4ff",
    cursor: "#3de4ff",
    selection: "#43205a",
  },
  light: {
    text: "#14141c",
    muted: "#5f5f73",
    accent: "#b000a8",
    pink: "#7a6000",
    green: "#00733a",
    code: "#006f8f",
    cursor: "#b000a8",
    selection: "#f6d6f5",
  },
};

/** Zesty: lime headings, tangerine bold, lemon links, mint code. */
const CITRUS: EditorTheme = {
  id: "citrus",
  label: "Citrus",
  dark: {
    text: "#f0eedc",
    muted: "#a3a08a",
    accent: "#c5e85a",
    pink: "#ffa94d",
    green: "#ffe066",
    code: "#7fd8c4",
    cursor: "#c5e85a",
    selection: "#3d4420",
  },
  light: {
    text: "#1c1c10",
    muted: "#65634f",
    accent: "#436c00",
    pink: "#b54a00",
    green: "#7d6500",
    code: "#0f7362",
    cursor: "#436c00",
    selection: "#eef2c8",
  },
};

export const EDITOR_THEMES: readonly EditorTheme[] = [
  VERCEL,
  EMBER,
  GLACIER,
  MOSS,
  DUSK,
  INK,
  SAKURA,
  DUNE,
  NEON,
  CITRUS,
];

export const DEFAULT_EDITOR_THEME_ID: EditorThemeId = "vercel";

export function isEditorThemeId(value: unknown): value is EditorThemeId {
  return EDITOR_THEMES.some((theme) => theme.id === value);
}

export function getEditorTheme(id: EditorThemeId): EditorTheme {
  return EDITOR_THEMES.find((theme) => theme.id === id) ?? VERCEL;
}

/*
 * The chosen theme is a personal editor preference, kept in this browser
 * like the navigation keybinds. A tiny store lets the sidebar's Themes panel
 * and the editor share it without threading props.
 */

export const EDITOR_THEME_STORAGE_KEY = "better-slides:editor-theme";

let state: EditorThemeId | null = null;
const listeners = new Set<() => void>();

function readSavedTheme(): EditorThemeId {
  try {
    const raw = window.localStorage.getItem(EDITOR_THEME_STORAGE_KEY);
    return isEditorThemeId(raw) ? raw : DEFAULT_EDITOR_THEME_ID;
  } catch {
    return DEFAULT_EDITOR_THEME_ID;
  }
}

function setState(next: EditorThemeId) {
  state = next;
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeEditorTheme(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getEditorThemeState(): EditorThemeId {
  if (state === null) {
    state = readSavedTheme();
  }
  return state;
}

export function getServerEditorThemeState(): EditorThemeId {
  return DEFAULT_EDITOR_THEME_ID;
}

/** Applies a theme to the editor and keeps it in this browser. */
export function saveEditorTheme(id: EditorThemeId): void {
  try {
    window.localStorage.setItem(EDITOR_THEME_STORAGE_KEY, id);
  } catch {
    // Private mode or full storage: the choice still applies until reload.
  }
  setState(id);
}
