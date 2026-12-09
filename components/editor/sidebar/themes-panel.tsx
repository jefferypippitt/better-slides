"use client";

import {
  FireIcon,
  FlowerIcon,
  type Icon,
  LeafIcon,
  LightningIcon,
  MoonStarsIcon,
  OrangeSliceIcon,
  PenNibIcon,
  SnowflakeIcon,
  SunIcon,
  TriangleIcon,
} from "@phosphor-icons/react";
import { PanelCard, SidePanel } from "@/components/editor/sidebar/panel-card";
import { useEditorTheme } from "@/hooks/use-editor-theme";
import {
  EDITOR_THEMES,
  type EditorThemeId,
  saveEditorTheme,
} from "@/lib/editor-themes";

export const THEMES_PANEL_ID = "editor-themes-panel";

/** The icon each theme is known by. Add one with each new theme. */
const THEME_ICONS: Record<EditorThemeId, Icon> = {
  vercel: TriangleIcon,
  ember: FireIcon,
  glacier: SnowflakeIcon,
  moss: LeafIcon,
  dusk: MoonStarsIcon,
  ink: PenNibIcon,
  sakura: FlowerIcon,
  dune: SunIcon,
  neon: LightningIcon,
  citrus: OrangeSliceIcon,
};

/**
 * The Write tab's editor themes, opened from the Editor Themes row: one card
 * per theme in lib/editor-themes.ts, like the Templates list. Clicking a card
 * applies it to the editor right away; the current one stays highlighted.
 */
export function ThemesPanel({ open }: { open: boolean }) {
  const active = useEditorTheme();
  if (!open) {
    return null;
  }

  return (
    <SidePanel id={THEMES_PANEL_ID} label="Editor Themes">
      {EDITOR_THEMES.map((theme) => (
        <PanelCard
          icon={THEME_ICONS[theme.id]}
          key={theme.id}
          label={theme.label}
          onClick={() => saveEditorTheme(theme.id)}
          selected={theme.id === active}
          title={`Use the ${theme.label} editor theme`}
        />
      ))}
    </SidePanel>
  );
}
