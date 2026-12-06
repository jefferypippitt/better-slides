"use client";

import {
  ArrowCounterClockwiseIcon,
  LockSimpleIcon,
  LockSimpleOpenIcon,
  ShuffleIcon,
} from "@phosphor-icons/react";
import { Fragment, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  coerceTypesetValue,
  type DeckTypography,
  getSlideFont,
  getSlideFontFamily,
  getTypesetFlowOption,
  getTypesetLeadingOption,
  getTypesetMeasureOption,
  getTypesetSizeOption,
  isDefaultDeckTypography,
  SLIDE_FONT_CATEGORIES,
  SLIDE_FONTS,
  shuffleDeckTypography,
  TYPESET_FLOWS,
  TYPESET_FONT_ROLES,
  TYPESET_LEADINGS,
  TYPESET_MEASURES,
  TYPESET_SETTINGS,
  TYPESET_SIZES,
  type TypesetSetting,
  type TypographyOverride,
} from "@/lib/deck-typeset";

export const TYPESET_PANEL_ID = "deck-typeset-panel";

/** Whether panel edits change the whole deck or only the selected slide. */
export type TypographyScope = "deck" | "slide";

/** Everything the panel shows and changes, passed down as one object. */
export interface TypesetPanelControls {
  /** Whether any slide differs from the default typography. */
  canResetAll: boolean;
  /** The deck's own typography, shown as the "Deck" choice in slide scope. */
  deckTypography: DeckTypography;
  /** Slide scope: stop overriding these settings so they follow the deck. */
  onClearSettings: (settings: TypesetSetting[]) => void;
  /** A temporary override shown on the slide while browsing; null clears it. */
  onPreview: (preview: TypographyOverride | null) => void;
  /** Deck scope: back to the defaults. Slide scope: drop the slide's override. */
  onReset: () => void;
  /** Every slide back to the default: resets the deck and drops slide overrides. */
  onResetAll: () => void;
  /** Sets these settings in the current scope. */
  onSettingsChange: (settings: TypographyOverride) => void;
  /** Settings the selected slide sets for itself. */
  overridden: ReadonlySet<TypesetSetting>;
  scope: TypographyScope;
  /** The selected slide's name; without one only deck scope is offered. */
  slideLabel?: string;
  /** What the current scope renders with. */
  typography: DeckTypography;
}

/** Radio value for "follow the deck" in slide scope; never a real setting value. */
const FOLLOW_DECK = "__deck__";

interface PickerOption {
  fontFamily?: string;
  label: string;
  value: string;
}

interface PickerGroup {
  label?: string;
  options: readonly PickerOption[];
}

interface TypesetPickerProps {
  groups: readonly PickerGroup[];
  label: string;
  locked: boolean;
  onCommit: (value: string) => void;
  onPreview: (value: string) => void;
  onPreviewEnd: () => void;
  onToggleLock: () => void;
  overridden: boolean;
  value: string;
  valueFontFamily?: string;
  valueLabel: string;
}

/**
 * One row of the panel. Opening it lists the options to the right; moving
 * through them (pointer or arrow keys) previews each on the slide, and
 * choosing one keeps it. Closing without choosing reverts the preview.
 */
function TypesetPicker({
  groups,
  label,
  locked,
  onCommit,
  onPreview,
  onPreviewEnd,
  onToggleLock,
  overridden,
  value,
  valueFontFamily,
  valueLabel,
}: TypesetPickerProps) {
  return (
    <div className="flex items-center gap-1">
      <DropdownMenu
        onOpenChange={(open) => {
          if (!open) {
            onPreviewEnd();
          }
        }}
      >
        <DropdownMenuTrigger asChild>
          <button
            className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left transition-colors hover:bg-accent/30 data-[state=open]:bg-accent/60"
            type="button"
          >
            <span className="min-w-0">
              <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                {label}
                {overridden && (
                  <span
                    className="size-1.5 rounded-full bg-primary"
                    title="Set on this slide"
                  />
                )}
              </span>
              <span className="block truncate font-medium text-xs">
                {valueLabel}
              </span>
            </span>
            {valueFontFamily && (
              <span
                aria-hidden
                className="shrink-0 text-base leading-none"
                style={{ fontFamily: valueFontFamily }}
              >
                Aa
              </span>
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="max-h-96 min-w-48"
          side="right"
          sideOffset={10}
        >
          <DropdownMenuRadioGroup onValueChange={onCommit} value={value}>
            {groups.map((group, index) => (
              <Fragment key={group.label ?? index}>
                {index > 0 && <DropdownMenuSeparator />}
                {group.label && (
                  <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
                )}
                {group.options.map((option) => (
                  <DropdownMenuRadioItem
                    key={option.value}
                    onFocus={() => onPreview(option.value)}
                    value={option.value}
                  >
                    <span style={{ fontFamily: option.fontFamily }}>
                      {option.label}
                    </span>
                  </DropdownMenuRadioItem>
                ))}
              </Fragment>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button
        aria-label={locked ? `Unlock ${label}` : `Lock ${label}`}
        aria-pressed={locked}
        className={locked ? "text-foreground" : "text-muted-foreground/60"}
        onClick={onToggleLock}
        size="icon-sm"
        title={locked ? `${label} is kept on shuffle` : `Keep ${label}`}
        variant="ghost"
      >
        {locked ? (
          <LockSimpleIcon size={13} />
        ) : (
          <LockSimpleOpenIcon size={13} />
        )}
      </Button>
    </div>
  );
}

const FONT_GROUPS: readonly PickerGroup[] = SLIDE_FONT_CATEGORIES.map(
  (category) => ({
    label: category.label,
    options: SLIDE_FONTS.filter((font) => font.category === category.value).map(
      (font) => ({
        value: font.id,
        label: font.label,
        fontFamily: getSlideFontFamily(font.id),
      })
    ),
  })
);

const RHYTHM_PICKERS = [
  { setting: "size", label: "Size", options: TYPESET_SIZES },
  { setting: "leading", label: "Leading", options: TYPESET_LEADINGS },
  { setting: "flow", label: "Flow", options: TYPESET_FLOWS },
  { setting: "measure", label: "Measure", options: TYPESET_MEASURES },
] as const satisfies readonly {
  label: string;
  options: readonly PickerOption[];
  setting: TypesetSetting;
}[];

/** A setting's current value as a label, e.g. "Lora" or "Regular (1.45)". */
function getSettingLabel(
  setting: TypesetSetting,
  typography: DeckTypography
): string {
  switch (setting) {
    case "heading":
    case "body":
    case "mono":
      return getSlideFont(typography[setting]).label;
    case "size":
      return getTypesetSizeOption(typography.size).label;
    case "leading":
      return getTypesetLeadingOption(typography.leading).label;
    case "flow":
      return getTypesetFlowOption(typography.flow).label;
    default:
      return getTypesetMeasureOption(typography.measure).label;
  }
}

export interface TypesetPanelProps {
  controls: TypesetPanelControls;
}

/**
 * Typography controls, modelled on the shadcn Typeset builder: fonts for
 * headings, body text and code, then size and rhythm, then shuffle and reset.
 * They edit the whole deck, or just the selected slide on top of the deck.
 */
export function TypesetPanel({ controls }: TypesetPanelProps) {
  const {
    canResetAll,
    deckTypography,
    onClearSettings,
    onPreview,
    onReset,
    onResetAll,
    onSettingsChange,
    overridden,
    scope,
    slideLabel,
    typography,
  } = controls;
  const [locks, setLocks] = useState<ReadonlySet<TypesetSetting>>(
    () => new Set()
  );
  const isSlideScope = scope === "slide" && Boolean(slideLabel);

  function preview(setting: TypesetSetting, value: string) {
    if (value === FOLLOW_DECK) {
      onPreview({ [setting]: deckTypography[setting] });
      return;
    }
    const coerced = coerceTypesetValue(setting, value);
    if (coerced !== null) {
      onPreview({ [setting]: coerced });
    }
  }

  function commit(setting: TypesetSetting, value: string) {
    onPreview(null);
    if (value === FOLLOW_DECK) {
      onClearSettings([setting]);
      return;
    }
    const coerced = coerceTypesetValue(setting, value);
    const unchanged =
      coerced === typography[setting] &&
      (!isSlideScope || overridden.has(setting));
    if (coerced !== null && !unchanged) {
      onSettingsChange({ [setting]: coerced });
    }
  }

  function toggleLock(setting: TypesetSetting) {
    setLocks((current) => {
      const next = new Set(current);
      if (next.has(setting)) {
        next.delete(setting);
      } else {
        next.add(setting);
      }
      return next;
    });
  }

  function shuffle() {
    const next = shuffleDeckTypography(typography, locks);
    const changes: Record<string, string> = {};
    for (const setting of TYPESET_SETTINGS) {
      if (!locks.has(setting)) {
        changes[setting] = next[setting];
      }
    }
    onSettingsChange(changes as TypographyOverride);
  }

  function groupsFor(
    setting: TypesetSetting,
    groups: readonly PickerGroup[]
  ): readonly PickerGroup[] {
    if (!isSlideScope) {
      return groups;
    }
    return [
      {
        options: [
          {
            value: FOLLOW_DECK,
            label: `Deck · ${getSettingLabel(setting, deckTypography)}`,
          },
        ],
      },
      ...groups,
    ];
  }

  function pickerProps(setting: TypesetSetting) {
    const isOverridden = isSlideScope && overridden.has(setting);
    return {
      label:
        TYPESET_FONT_ROLES.find((role) => role.value === setting)?.label ??
        RHYTHM_PICKERS.find((picker) => picker.setting === setting)?.label ??
        setting,
      locked: locks.has(setting),
      onCommit: (value: string) => commit(setting, value),
      onPreview: (value: string) => preview(setting, value),
      onPreviewEnd: () => onPreview(null),
      onToggleLock: () => toggleLock(setting),
      overridden: isOverridden,
      value: isSlideScope && !isOverridden ? FOLLOW_DECK : typography[setting],
      valueLabel: getSettingLabel(setting, typography),
    };
  }

  const allLocked = locks.size === TYPESET_SETTINGS.length;
  const canReset = isSlideScope
    ? overridden.size > 0
    : !isDefaultDeckTypography(typography);

  return (
    <aside
      aria-label="Typography"
      className="flex h-full w-56 shrink-0 flex-col border-r bg-background"
      id={TYPESET_PANEL_ID}
    >
      <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto p-2">
        {TYPESET_FONT_ROLES.map((role) => (
          <TypesetPicker
            groups={groupsFor(role.value, FONT_GROUPS)}
            key={role.value}
            valueFontFamily={getSlideFontFamily(typography[role.value])}
            {...pickerProps(role.value)}
          />
        ))}

        {RHYTHM_PICKERS.map((picker) => (
          <TypesetPicker
            groups={groupsFor(picker.setting, [{ options: picker.options }])}
            key={picker.setting}
            {...pickerProps(picker.setting)}
          />
        ))}
      </div>

      <div className="flex flex-col gap-1.5 border-t p-2">
        <Button
          disabled={allLocked}
          onClick={shuffle}
          size="sm"
          variant="default"
        >
          Shuffle
          <ShuffleIcon data-icon="inline-end" />
        </Button>
        <Button
          disabled={!canReset}
          onClick={onReset}
          size="sm"
          title={
            isSlideScope ? "Use the deck's typography on this slide" : undefined
          }
          variant="outline"
        >
          {isSlideScope ? "Default" : "Reset"}
          <ArrowCounterClockwiseIcon data-icon="inline-end" />
        </Button>
        <Button
          disabled={!canResetAll}
          onClick={() => {
            onPreview(null);
            onResetAll();
          }}
          size="sm"
          title="Default typography on every slide"
          variant="ghost"
        >
          Reset all
          <ArrowCounterClockwiseIcon data-icon="inline-end" />
        </Button>
      </div>
    </aside>
  );
}
