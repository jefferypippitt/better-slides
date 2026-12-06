"use client";

import { Kbd } from "@/components/ui/kbd";
import { formatNavigationKeyLabel } from "@/lib/navigation-keybinds";

export const NAVIGATION_KEYBINDS_PANEL_ID = "deck-navigation-keybinds-panel";

export interface NavigationKeybindsPanelProps {
  nextKey: string;
  onSetNextKey: () => void;
  onSetPrevKey: () => void;
  prevKey: string;
}

interface KeybindRowProps {
  label: string;
  onClick: () => void;
  value: string;
}

function KeybindRow({ label, onClick, value }: KeybindRowProps) {
  return (
    <button
      aria-label={`Set ${label} key, currently ${formatNavigationKeyLabel(value)}`}
      className="flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left transition-colors hover:bg-accent/30"
      onClick={onClick}
      type="button"
    >
      <span className="min-w-0">
        <span className="block text-[10px] text-muted-foreground">{label}</span>
        <span className="block truncate font-medium text-xs">Set key</span>
      </span>
      <Kbd>{formatNavigationKeyLabel(value)}</Kbd>
    </button>
  );
}

/** The keys that move between slides, opened from the Navigation Keybinds row. */
export function NavigationKeybindsPanel({
  nextKey,
  onSetNextKey,
  onSetPrevKey,
  prevKey,
}: NavigationKeybindsPanelProps) {
  return (
    <aside
      aria-label="Navigation Keybinds"
      className="flex h-full w-56 shrink-0 flex-col border-r bg-background"
      id={NAVIGATION_KEYBINDS_PANEL_ID}
    >
      <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto p-2">
        <KeybindRow label="Previous" onClick={onSetPrevKey} value={prevKey} />
        <KeybindRow label="Next" onClick={onSetNextKey} value={nextKey} />
      </div>
    </aside>
  );
}
