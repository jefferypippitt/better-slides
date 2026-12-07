"use client";

import {
  ArrowCounterClockwiseIcon,
  ArrowLineDownIcon,
  ArrowLineUpIcon,
  CrosshairSimpleIcon,
  EraserIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  CORNER_RADIUS_OPTIONS,
  type CornerRadius,
  isCornerRadius,
} from "@/lib/corner-radius";

export type GridViewMode = "off" | "lines";
export type GridSize = 5 | 10 | 20;

const GRID_SIZES: readonly GridSize[] = [5, 10, 20];

/**
 * Every toolbar control is 28px (size "sm"), like the Write / Layout toggle,
 * with its text first and any icon after it.
 */
const TOGGLE_ITEM_CLASSES =
  "px-2 text-muted-foreground data-[state=on]:bg-accent data-[state=on]:text-foreground";
const LABEL_CLASSES =
  "shrink-0 font-medium text-[0.8rem] text-muted-foreground";

function isGridSize(value: number): value is GridSize {
  return GRID_SIZES.some((size) => size === value);
}

function ToolbarDivider() {
  return <div className="mx-0.5 h-4 w-px shrink-0 bg-border" />;
}

interface LayoutToolbarProps {
  canBringForward: boolean;
  canSendBackward: boolean;
  canUndo: boolean;
  centerGuidesEnabled: boolean;
  /** The selected image's corners; undefined when no image is selected. */
  cornerRadius: CornerRadius | undefined;
  gridSize: GridSize;
  gridViewMode: GridViewMode;
  onBringForward: () => void;
  onCenterGuidesChange: (enabled: boolean) => void;
  onCornerRadiusChange: (value: CornerRadius) => void;
  onGridSizeChange: (size: GridSize) => void;
  onGridViewModeChange: (mode: GridViewMode) => void;
  onReset: () => void;
  onSendBackward: () => void;
  onUndo: () => void;
  /** The text color control, shown when a text box is selected. */
  textColor?: ReactNode;
  /** Pinned at the right end, clear of the theme button (e.g. Present). */
  toolbarEnd?: ReactNode;
}

/** The layout canvas's toolbar: grid, guides, history, stacking, styling. */
export function LayoutToolbar({
  canBringForward,
  canSendBackward,
  canUndo,
  centerGuidesEnabled,
  cornerRadius,
  gridSize,
  gridViewMode,
  onBringForward,
  onCenterGuidesChange,
  onCornerRadiusChange,
  onGridSizeChange,
  onGridViewModeChange,
  onReset,
  onSendBackward,
  onUndo,
  textColor,
  toolbarEnd,
}: LayoutToolbarProps) {
  return (
    <div className="flex h-9 shrink-0 items-center gap-2 border-b px-2">
      {/* Scrolls sideways when the canvas column is too narrow for it all. */}
      <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto *:shrink-0">
        <span className={LABEL_CLASSES}>Grid</span>
        <ToggleGroup
          aria-label="Grid"
          onValueChange={(next) => {
            if (next === "off" || next === "lines") {
              onGridViewModeChange(next);
            }
          }}
          size="sm"
          type="single"
          value={gridViewMode}
          variant="outline"
        >
          <ToggleGroupItem className={TOGGLE_ITEM_CLASSES} value="off">
            Off
          </ToggleGroupItem>
          <ToggleGroupItem className={TOGGLE_ITEM_CLASSES} value="lines">
            Lines
          </ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup
          aria-label="Grid size"
          onValueChange={(next) => {
            const size = Number(next);
            if (isGridSize(size)) {
              onGridSizeChange(size);
            }
          }}
          size="sm"
          type="single"
          value={String(gridSize)}
          variant="outline"
        >
          {GRID_SIZES.map((size) => (
            <ToggleGroupItem
              className={TOGGLE_ITEM_CLASSES}
              key={size}
              value={String(size)}
            >
              {size}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <ToolbarDivider />
        <Toggle
          className={TOGGLE_ITEM_CLASSES}
          onPressedChange={onCenterGuidesChange}
          pressed={centerGuidesEnabled}
          size="sm"
          variant="outline"
        >
          Center axes
          <CrosshairSimpleIcon />
        </Toggle>
        <ToolbarDivider />
        <Button disabled={!canUndo} onClick={onUndo} size="sm" variant="ghost">
          Undo
          <ArrowCounterClockwiseIcon data-icon="inline-end" />
        </Button>
        <Button onClick={onReset} size="sm" variant="ghost">
          Reset
          <EraserIcon data-icon="inline-end" />
        </Button>
        <ToolbarDivider />
        <Button
          disabled={!canBringForward}
          onClick={onBringForward}
          size="sm"
          variant="ghost"
        >
          Bring Forward
          <ArrowLineUpIcon data-icon="inline-end" />
        </Button>
        <Button
          disabled={!canSendBackward}
          onClick={onSendBackward}
          size="sm"
          variant="ghost"
        >
          Send Backward
          <ArrowLineDownIcon data-icon="inline-end" />
        </Button>
        {cornerRadius && (
          <>
            <ToolbarDivider />
            <span className={LABEL_CLASSES}>Corners</span>
            <ToggleGroup
              aria-label="Image corners"
              onValueChange={(next) => {
                if (isCornerRadius(next)) {
                  onCornerRadiusChange(next);
                }
              }}
              size="sm"
              type="single"
              value={cornerRadius}
              variant="outline"
            >
              {CORNER_RADIUS_OPTIONS.map((option) => (
                <ToggleGroupItem
                  className={TOGGLE_ITEM_CLASSES}
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </>
        )}
        {textColor && (
          <>
            <ToolbarDivider />
            {textColor}
          </>
        )}
      </div>
      {toolbarEnd && (
        // mr-9 leaves room for the theme button fixed in this corner.
        <div className="mr-9 flex shrink-0 items-center">{toolbarEnd}</div>
      )}
    </div>
  );
}
