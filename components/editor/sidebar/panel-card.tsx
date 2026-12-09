"use client";

import type { Icon } from "@phosphor-icons/react";
import type { DragEvent } from "react";
import { Spinner } from "@/components/ui/spinner";

const CARD_CLASSES =
  "flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left transition-colors";
/**
 * A card without a category keeps the height of one with it (10px category
 * line + 12px label + padding and border = 45px), so every card in a panel
 * matches the Fonts rows.
 */
const NO_CATEGORY_CLASSES = "min-h-11.25";
const TONE_CLASSES = {
  default: "hover:bg-accent/30",
  warning:
    "border-yellow-500/40 bg-yellow-500/5 text-yellow-700 hover:bg-yellow-500/10 dark:text-yellow-400",
} as const;

interface PanelCardBaseProps {
  /** Waiting on the server: a spinner takes the icon's place. */
  busy?: boolean;
  /** Small grey line above the label, like the role on a Fonts row. */
  category?: string;
  /** Leave out for a text-only card, like a template. */
  icon?: Icon;
  label: string;
  /** The current choice in a pick-one list, like the active editor theme. */
  selected?: boolean;
  /** Accessible name when the label alone is not enough, e.g. "Add Image". */
  title?: string;
  /** "warning" marks something to fix, like a widget still to upload. */
  tone?: "default" | "warning";
}

interface PanelCardButtonProps extends PanelCardBaseProps {
  href?: undefined;
  onClick: () => void;
  onDragStart?: (event: DragEvent<HTMLButtonElement>) => void;
}

interface PanelCardLinkProps extends PanelCardBaseProps {
  /** Opens in a new tab. */
  href: string;
  onClick?: undefined;
  onDragStart?: undefined;
}

export type PanelCardProps = PanelCardButtonProps | PanelCardLinkProps;

function PanelCardContent({
  busy,
  category,
  icon: CardIcon,
  label,
}: Pick<PanelCardBaseProps, "busy" | "category" | "icon" | "label">) {
  return (
    <>
      <span className="min-w-0">
        {category && (
          <span className="block truncate text-[10px] text-muted-foreground">
            {category}
          </span>
        )}
        <span className="block truncate font-medium text-xs">{label}</span>
      </span>
      {busy && <Spinner className="shrink-0 text-muted-foreground" />}
      {!busy && CardIcon && (
        <CardIcon
          aria-hidden
          className="shrink-0 text-muted-foreground"
          size={16}
        />
      )}
    </>
  );
}

/**
 * The small card every sidebar panel is built from, matching the Fonts
 * panel's rows: a grey category over the label, an icon on the right.
 */
export function PanelCard(props: PanelCardProps) {
  const {
    busy,
    category,
    icon,
    label,
    selected,
    title,
    tone = "default",
  } = props;
  const toneClasses = selected ? "bg-accent/60" : TONE_CLASSES[tone];
  const cardClasses = `${CARD_CLASSES} ${toneClasses} ${category ? "" : NO_CATEGORY_CLASSES}`;
  if (props.href !== undefined) {
    return (
      <a
        aria-label={title}
        className={cardClasses}
        href={props.href}
        rel="noopener noreferrer"
        target="_blank"
      >
        <PanelCardContent category={category} icon={icon} label={label} />
      </a>
    );
  }
  return (
    <button
      aria-label={title}
      aria-pressed={selected}
      className={`${cardClasses} ${props.onDragStart ? "cursor-grab active:cursor-grabbing" : ""}`}
      disabled={busy}
      draggable={Boolean(props.onDragStart)}
      onClick={props.onClick}
      onDragStart={props.onDragStart}
      title={title}
      type="button"
    >
      <PanelCardContent
        busy={busy}
        category={category}
        icon={icon}
        label={label}
      />
    </button>
  );
}

/**
 * The footer every panel's actions sit in, like the Slides column's Add
 * Slide, Delete Slide and Reset All: pinned to the bottom under a rule.
 */
export const PANEL_ACTIONS_CLASSES = "flex flex-col gap-1.5 border-t p-2";

/**
 * A sidebar panel: the column that opens beside the sidebar. Its list
 * scrolls; `actions` (Save, Reset All, Delete, …) stay at the bottom.
 */
export function SidePanel({
  actions,
  children,
  id,
  label,
}: {
  actions?: React.ReactNode;
  children?: React.ReactNode;
  id: string;
  label: string;
}) {
  return (
    <aside
      aria-label={label}
      className="flex h-full w-56 shrink-0 flex-col border-r bg-background"
      id={id}
    >
      <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto p-2">
        {children}
      </div>
      {actions && <div className={PANEL_ACTIONS_CLASSES}>{actions}</div>}
    </aside>
  );
}
