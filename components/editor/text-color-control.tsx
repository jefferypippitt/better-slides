"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TEXT_COLOR_PRESETS } from "@/lib/text-color";

/** Starting value for the native picker when the draft uses the theme color. */
const PICKER_FALLBACK_COLOR = "#000000";

interface TextColorDialogProps {
  onOpenChange: (open: boolean) => void;
  /** Writes the color once. `undefined` keeps the theme color. */
  onSave: (color: string | undefined) => void;
  open: boolean;
  value: string | undefined;
}

/** Color picker for a text box, opened from the canvas Color badge. */
export function TextColorDialog({
  onOpenChange,
  onSave,
  open,
  value,
}: TextColorDialogProps) {
  const [draft, setDraft] = useState(value);
  const isDefault = draft === undefined;
  const isPreset = TEXT_COLOR_PRESETS.some((preset) => preset.value === draft);
  const isCustom = !(isDefault || isPreset);

  useEffect(() => {
    if (open) {
      setDraft(value);
    }
  }, [open, value]);

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Text color</DialogTitle>
          <DialogDescription>
            Choose a color, then save. Default uses the theme color.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          {TEXT_COLOR_PRESETS.map((preset) => {
            const isActive = preset.value === draft;
            return (
              <button
                aria-label={preset.label}
                aria-pressed={isActive}
                className={`size-7 rounded-full ring-offset-2 ring-offset-background transition hover:scale-110 ${
                  isActive ? "ring-2 ring-foreground" : "ring-1 ring-border"
                }`}
                key={preset.value}
                onClick={() => setDraft(preset.value)}
                style={{ backgroundColor: preset.value }}
                title={preset.label}
                type="button"
              />
            );
          })}
        </div>
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">Custom</span>
          <span
            className={`relative size-8 overflow-hidden rounded-md ring-offset-2 ring-offset-background ${
              isCustom ? "ring-2 ring-foreground" : "ring-1 ring-border"
            }`}
          >
            <span
              aria-hidden
              className="block size-full"
              style={{
                background: isCustom
                  ? draft
                  : "conic-gradient(#ef4444, #eab308, #22c55e, #3b82f6, #a855f7, #ef4444)",
              }}
            />
            <input
              aria-label="Custom text color"
              className="absolute inset-0 cursor-pointer opacity-0"
              onChange={(event) => setDraft(event.target.value)}
              type="color"
              value={draft ?? PICKER_FALLBACK_COLOR}
            />
          </span>
          <span
            className="font-medium text-lg leading-none"
            style={draft ? { color: draft } : undefined}
          >
            Sample
          </span>
        </label>
        <DialogFooter>
          <Button
            aria-pressed={isDefault}
            onClick={() => setDraft(undefined)}
            type="button"
            variant={isDefault ? "secondary" : "outline"}
          >
            Default
          </Button>
          <Button onClick={() => onSave(draft)} type="button">
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
