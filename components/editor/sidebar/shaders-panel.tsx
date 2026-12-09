"use client";

import {
  ArrowCounterClockwiseIcon,
  CaretDownIcon,
  StackIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import { SidePanel } from "@/components/editor/sidebar/panel-card";
import {
  SaveStyleButton,
  type StyleDraftControls,
} from "@/components/editor/sidebar/style-draft-bar";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  getSlideShaderLabel,
  SHADER_SETTING_CONTROLS,
  type ShaderSettings,
  SLIDE_SHADER_OPTIONS,
  type SlideShaderId,
} from "@/lib/deck-shaders";

export const SHADERS_PANEL_ID = "deck-shaders-panel";

/**
 * Same box as the Transitions panel's options: text only, one line, the
 * chosen one filled.
 */
const OPTION_CLASSES =
  "flex items-center rounded-md border text-left font-medium text-xs transition-colors";

export interface ShadersPanelControls {
  /** Whether some slide looks different from the rest. */
  canApplyToAll: boolean;
  /** Whether the deck or any slide differs from the default (no shader). */
  canResetAll: boolean;
  /** Unsaved changes, saved together with Fonts and Transitions. */
  draft: StyleDraftControls;
  /** Puts the shown shader and settings on every slide, unsaved until Save. */
  onApplyToAll: () => void;
  /** Sets the shader for every slide, or for the selected slide only. */
  onChange: (shader: SlideShaderId) => void;
  /** No shader on any slide, unsaved until Save. */
  onResetAll: () => void;
  /** Changes playground settings for the shader shown. */
  onSettingsChange: (changes: Partial<ShaderSettings>) => void;
  /** Playground settings for the shader shown. */
  settings: ShaderSettings;
  /** The selected slide's name, when the panel edits only that slide. */
  slideLabel?: string;
  /** The shader shown: the selected slide's, or every slide's. */
  value: SlideShaderId;
}

/**
 * The playground under the selected shader: a slider per setting with its
 * value. The Layout canvas shows every change live; Save keeps them.
 */
function ShaderPlayground({
  onChange,
  settings,
  shaderLabel,
}: {
  onChange: (changes: Partial<ShaderSettings>) => void;
  settings: ShaderSettings;
  shaderLabel: string;
}) {
  return (
    <section
      aria-label={`${shaderLabel} playground`}
      className="flex flex-col gap-3 rounded-md border bg-muted/30 px-2.5 py-2"
    >
      {SHADER_SETTING_CONTROLS.map((control) => {
        const value = settings[control.key];
        const id = `shader-setting-${control.key}`;
        return (
          <div className="flex flex-col gap-1.5" key={control.key}>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor={id}>{control.label}</label>
              <span className="text-[10px] text-muted-foreground tabular-nums">
                {control.format(value)}
              </span>
            </div>
            <Slider
              aria-label={control.label}
              id={id}
              max={control.max}
              min={control.min}
              onValueChange={([next]) => {
                if (next !== undefined) {
                  onChange({ [control.key]: next });
                }
              }}
              step={control.step}
              value={[value]}
            />
          </div>
        );
      })}
    </section>
  );
}

/**
 * One choice in the list, sized like a Transitions option. The chosen
 * shader shows a chevron at its right end that opens its playground; it is
 * a button of its own beside the label, so the row holds two buttons.
 */
function ShaderOption({
  label,
  onSelect,
  onTogglePlayground,
  playgroundId,
  playgroundOpen,
  selected,
  title,
}: {
  label: string;
  onSelect: () => void;
  /** Leave out when this option has no playground. */
  onTogglePlayground?: () => void;
  playgroundId?: string;
  playgroundOpen?: boolean;
  selected: boolean;
  title: string;
}) {
  return (
    <div
      className={`${OPTION_CLASSES} ${selected ? "bg-accent/60" : "hover:bg-accent/30"}`}
    >
      <button
        aria-pressed={selected}
        className="min-w-0 flex-1 truncate px-2 py-1.5 text-left"
        onClick={onSelect}
        title={title}
        type="button"
      >
        {label}
      </button>
      {onTogglePlayground && (
        <button
          aria-controls={playgroundId}
          aria-expanded={playgroundOpen}
          aria-label={
            playgroundOpen
              ? `Close ${label} settings`
              : `Open ${label} settings`
          }
          className="flex shrink-0 items-center self-stretch px-2 text-muted-foreground transition-colors hover:text-foreground"
          onClick={onTogglePlayground}
          title="Speed, scale, opacity and hue"
          type="button"
        >
          <CaretDownIcon
            aria-hidden
            className={`transition-transform ${playgroundOpen ? "rotate-180" : ""}`}
            size={12}
          />
        </button>
      )}
    </div>
  );
}

/**
 * Picks the animated background behind the slides: for the whole deck or,
 * with a slide selected in Layout, for that slide on top of the deck. One
 * option per shader in lib/deck-shaders.ts, styled like the Transitions
 * options; the selected shader's chevron opens its playground. The Layout canvas shows
 * every choice live.
 */
function ShadersPanelContent({ controls }: { controls: ShadersPanelControls }) {
  const {
    canApplyToAll,
    canResetAll,
    draft,
    onApplyToAll,
    onChange,
    onResetAll,
    onSettingsChange,
    settings,
    slideLabel,
    value,
  } = controls;
  const [playgroundOpen, setPlaygroundOpen] = useState(false);

  return (
    <SidePanel
      actions={
        <>
          <SaveStyleButton draft={draft} />
          <Button
            disabled={!canApplyToAll}
            onClick={onApplyToAll}
            size="sm"
            title={
              slideLabel
                ? `Use ${slideLabel}'s shader on every slide`
                : "Use this shader on every slide"
            }
            variant="secondary"
          >
            Apply to All
            <StackIcon data-icon="inline-end" />
          </Button>
          <Button
            disabled={!canResetAll}
            onClick={onResetAll}
            size="sm"
            title="No shader on any slide"
            variant="ghost"
          >
            Reset All
            <ArrowCounterClockwiseIcon data-icon="inline-end" />
          </Button>
        </>
      }
      id={SHADERS_PANEL_ID}
      label="Slide shaders"
    >
      {SLIDE_SHADER_OPTIONS.map((option) => {
        const selected = value === option.id;
        const canTune = selected && option.id !== "none";
        const label = getSlideShaderLabel(option.id);
        return (
          <div className="flex flex-col gap-1.5" key={option.id}>
            <ShaderOption
              label={option.label}
              onSelect={() => onChange(option.id)}
              onTogglePlayground={
                canTune
                  ? () => setPlaygroundOpen((isOpen) => !isOpen)
                  : undefined
              }
              playgroundId={`shader-playground-${option.id}`}
              playgroundOpen={playgroundOpen}
              selected={selected}
              title={`Use ${label} as the background`}
            />
            {canTune && playgroundOpen && (
              <div id={`shader-playground-${option.id}`}>
                <ShaderPlayground
                  onChange={onSettingsChange}
                  settings={settings}
                  shaderLabel={label}
                />
              </div>
            )}
          </div>
        );
      })}
    </SidePanel>
  );
}

export function ShadersPanel({
  controls,
  open,
}: {
  controls: ShadersPanelControls;
  open: boolean;
}) {
  return open ? <ShadersPanelContent controls={controls} /> : null;
}
