"use client";

import { CaretRightIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemTitle,
} from "@/components/ui/item";

export interface PanelToggleRowProps {
  disabled?: boolean;
  label: string;
  onToggle: () => void;
  open: boolean;
  /** Id of the panel this row opens, for aria-controls. */
  panelId: string;
}

/**
 * Sidebar row whose chevron opens a panel beside the sidebar and points back
 * to close it. Elements, Navigation Keybinds and Fonts all use it. Rows in
 * the deck sidebar are the small size: 30px tall, 12px text.
 */
export function PanelToggleRow({
  disabled = false,
  label,
  onToggle,
  open,
  panelId,
}: PanelToggleRowProps) {
  return (
    <Item
      className={`mt-1 gap-1 p-0.5 transition-colors ${
        open ? "bg-accent/40" : "hover:bg-accent/30"
      }`}
      size="xs"
      variant="outline"
    >
      <ItemContent className="min-w-0">
        <ItemTitle
          className="w-full max-w-full truncate rounded-md px-2 py-0.5 font-medium text-muted-foreground text-xs"
          title={label}
        >
          {label}
        </ItemTitle>
      </ItemContent>
      <ItemActions>
        <Button
          aria-controls={panelId}
          aria-expanded={open}
          aria-label={open ? `Close ${label}` : `Open ${label}`}
          className="shrink-0 text-muted-foreground"
          disabled={disabled}
          onClick={onToggle}
          size="icon-xs"
          variant="ghost"
        >
          <CaretRightIcon
            className={`transition-transform ${open ? "rotate-180" : ""}`}
            size={12}
          />
        </Button>
      </ItemActions>
    </Item>
  );
}
