import { useSyncExternalStore } from "react";

import {
  getEditorThemeState,
  getServerEditorThemeState,
  subscribeEditorTheme,
} from "@/lib/editor-themes";

/** The markdown editor's theme, as chosen in the Editor Themes panel. */
export function useEditorTheme() {
  return useSyncExternalStore(
    subscribeEditorTheme,
    getEditorThemeState,
    getServerEditorThemeState
  );
}
