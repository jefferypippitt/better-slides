"use client";

import { SidePanel } from "@/components/editor/sidebar/panel-card";
import { CLICK_STEP_MARKER } from "@/lib/click-steps";

export const CLICK_STEPS_PANEL_ID = "deck-click-steps-panel";

/** How click steps work, opened from the Click Steps row. */
export function ClickStepsPanel() {
  return (
    <SidePanel id={CLICK_STEPS_PANEL_ID} label="Click Steps">
      <div className="rounded-md border px-2 py-1.5 text-left">
        <span className="block text-[10px] text-muted-foreground">Hint</span>
        <p className="font-medium text-xs leading-relaxed">
          Add {CLICK_STEP_MARKER} after a line to reveal what comes next. Text
          or a picture.
        </p>
      </div>
    </SidePanel>
  );
}
