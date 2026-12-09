"use client";

import { CaretRightIcon, CheckIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemTitle,
} from "@/components/ui/item";
import { cn } from "@/lib/utils";

export type SidebarFeature = "elements" | "widgets" | "fonts" | "transitions";

export interface SidebarOption {
  readonly id: string;
  readonly label: string;
  /** Shown as checked: on the slide, or the current choice. */
  readonly selected: boolean;
}

export interface SidebarGroup {
  readonly id: SidebarFeature;
  readonly label: string;
  readonly options: readonly SidebarOption[];
}

interface SidebarCanvasProps {
  readonly groups: readonly SidebarGroup[];
  readonly onChoose: (feature: SidebarFeature, optionId: string) => void;
}

/**
 * The deck sidebar from /write, with the app's row styling. Each row opens
 * like an accordion to list what it can add to or change on the slide.
 */
export default function SidebarCanvas({
  groups,
  onChoose,
}: SidebarCanvasProps) {
  const [openGroup, setOpenGroup] = useState<SidebarFeature | null>(null);

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <p className="text-center font-mono font-semibold text-[12px] text-muted-foreground tracking-[0.12em]">
        style your deck
      </p>
      <div className="flex min-h-0 flex-1 flex-col border border-border bg-editor-surface">
        <div className="no-scrollbar min-h-0 flex-1 overflow-auto px-3 py-3">
          {groups.map((group) => {
            const open = openGroup === group.id;
            const listId = `landing-sidebar-${group.id}`;
            return (
              <div key={group.id}>
                <Item
                  className={cn(
                    "mt-1 gap-1 p-0.5 transition-colors",
                    open ? "bg-accent/40" : "hover:bg-accent/30"
                  )}
                  size="xs"
                  variant="outline"
                >
                  <ItemContent className="min-w-0">
                    <ItemTitle className="w-full max-w-full truncate rounded-md px-2 py-0.5 font-medium text-muted-foreground text-xs">
                      {group.label}
                    </ItemTitle>
                  </ItemContent>
                  <ItemActions>
                    <Button
                      aria-controls={listId}
                      aria-expanded={open}
                      aria-label={
                        open ? `Close ${group.label}` : `Open ${group.label}`
                      }
                      className="shrink-0 text-muted-foreground"
                      onClick={() => setOpenGroup(open ? null : group.id)}
                      size="icon-xs"
                      variant="ghost"
                    >
                      <CaretRightIcon
                        className={cn(
                          "transition-transform",
                          open && "rotate-90"
                        )}
                        size={12}
                      />
                    </Button>
                  </ItemActions>
                </Item>
                {open && (
                  <ul className="flex flex-col py-1" id={listId}>
                    {group.options.map((option) => (
                      <li key={option.id}>
                        <button
                          aria-pressed={option.selected}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 px-[11px] py-1 text-left text-xs transition-colors hover:bg-accent/40",
                            option.selected
                              ? "text-foreground"
                              : "text-muted-foreground"
                          )}
                          onClick={() => onChoose(group.id, option.id)}
                          type="button"
                        >
                          {option.label}
                          {option.selected && <CheckIcon size={12} />}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
