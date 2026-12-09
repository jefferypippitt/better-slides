"use client";

import {
  PuzzlePieceIcon,
  UploadSimpleIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { PanelCard, SidePanel } from "@/components/editor/sidebar/panel-card";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { WIDGET_DRAG_TYPE } from "@/lib/widget-boxes";

export const WIDGETS_PANEL_ID = "deck-widgets-panel";

/** The deck's uploaded TSX widgets and what can be done with them. */
export interface WidgetsPanelControls {
  /**
   * Components the markdown uses (like `<Chart />`) that are not uploaded
   * yet. Uploading one places it on the slides that use it.
   */
  missingNames: string[];
  /** Adds the widget to the selected slide as a box of its own. */
  onAdd: (componentName: string) => void;
  /** Opens the file picker to upload another TSX widget. */
  onUpload: () => void;
  /**
   * Open the Widgets panel when the sidebar appears, e.g. after "Go to slide
   * & upload" on a missing widget in the Preview tab.
   */
  openOnMount?: boolean;
  /** A widget file is uploading. */
  uploading?: boolean;
  /** Uploaded widget names, one per widget. */
  widgetNames: string[];
}

/**
 * Uploaded widgets, opened from the Widgets row. Click one to add it to the
 * slide, or drag it onto the canvas to drop it in place.
 */
export function WidgetsPanel({ controls }: { controls: WidgetsPanelControls }) {
  const { missingNames, onAdd, onUpload, uploading, widgetNames } = controls;
  return (
    <SidePanel
      actions={
        <Button disabled={uploading} onClick={onUpload} size="sm">
          {uploading ? "Uploading" : "Upload Widget"}
          {uploading ? (
            <Spinner data-icon="inline-end" />
          ) : (
            <UploadSimpleIcon data-icon="inline-end" />
          )}
        </Button>
      }
      id={WIDGETS_PANEL_ID}
      label="Widgets"
    >
      {missingNames.map((name) => (
        <PanelCard
          category="Upload"
          icon={WarningIcon}
          key={`missing-${name}`}
          label={`Missing: ${name}`}
          onClick={onUpload}
          title={`Your markdown uses <${name} />. Upload ${name}.tsx and it is placed on the slides that use it.`}
          tone="warning"
        />
      ))}
      {widgetNames.map((name) => (
        <PanelCard
          category="Widget"
          icon={PuzzlePieceIcon}
          key={name}
          label={name}
          onClick={() => onAdd(name)}
          onDragStart={(event) => {
            event.dataTransfer.setData(WIDGET_DRAG_TYPE, name);
            event.dataTransfer.effectAllowed = "copy";
          }}
          title={`Add ${name} to the slide`}
        />
      ))}
    </SidePanel>
  );
}
