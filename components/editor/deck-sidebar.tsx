"use client";

import { CaretRightIcon, PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import {
  AccountMenu,
  useAccountActions,
} from "@/components/editor/sidebar/account-menu";
import {
  CLICK_STEPS_PANEL_ID,
  ClickStepsPanel,
} from "@/components/editor/sidebar/click-steps-panel";
import {
  DECK_SETTINGS_PANEL_ID,
  DeckSettingsPanel,
} from "@/components/editor/sidebar/deck-settings-panel";
import {
  DeckSidebarDialogs,
  type KeybindDialogTarget,
} from "@/components/editor/sidebar/deck-sidebar-dialogs";
import {
  ELEMENTS_PANEL_ID,
  ElementsPanel,
} from "@/components/editor/sidebar/elements-panel";
import {
  NAVIGATION_KEYBINDS_PANEL_ID,
  NavigationKeybindsPanel,
} from "@/components/editor/sidebar/navigation-keybinds-panel";
import { PanelToggleRow } from "@/components/editor/sidebar/panel-toggle-row";
import {
  PRESENTER_PANEL_ID,
  PresenterPanel,
} from "@/components/editor/sidebar/presenter-panel";
import {
  SHADERS_PANEL_ID,
  ShadersPanel,
  type ShadersPanelControls,
} from "@/components/editor/sidebar/shaders-panel";
import {
  TEMPLATES_PANEL_ID,
  TemplatesPanel,
} from "@/components/editor/sidebar/templates-panel";
import {
  THEMES_PANEL_ID,
  ThemesPanel,
} from "@/components/editor/sidebar/themes-panel";
import {
  TRANSITIONS_PANEL_ID,
  TransitionsPanel,
  type TransitionsPanelControls,
} from "@/components/editor/sidebar/transitions-panel";
import {
  TYPESET_PANEL_ID,
  TypesetPanel,
  type TypesetPanelControls,
} from "@/components/editor/sidebar/typeset-panel";
import {
  WIDGETS_PANEL_ID,
  WidgetsPanel,
  type WidgetsPanelControls,
} from "@/components/editor/sidebar/widgets-panel";
import { NOTES_DIALOG_ID } from "@/components/editor/write/write-speaker-notes-dialog";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemTitle,
} from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DECK_LIMIT_MESSAGE, MAX_DECKS_PER_USER } from "@/lib/deck-limits";
import type { CanvasBox, Deck } from "@/lib/decks";
import {
  canUseAsNavigationKey,
  DEFAULT_NAVIGATION_KEYBINDS,
  formatNavigationKeyLabel,
  loadNavigationKeybinds,
  type NavigationKeybinds,
  normalizeNavigationKey,
  saveNavigationKeybinds,
} from "@/lib/navigation-keybinds";
import type { ShapeType } from "@/lib/shapes";

/** The panels that open beside the sidebar; only one is open at a time. */
type SidebarPanel =
  | "elements"
  | "widgets"
  | "keybinds"
  | "presenter"
  | "fonts"
  | "transitions"
  | "shaders"
  | "templates"
  | "themes"
  | "click-steps"
  | "deck";

/** These rows exist in both Write and Layout, so their panels stay open across a switch. */
function panelStaysOpenAcrossViews(panel: SidebarPanel | null): boolean {
  return panel === "fonts" || panel === "deck";
}

function ClickStepsPanelSlot({
  openPanel,
  writeView,
}: {
  openPanel: SidebarPanel | null;
  writeView: boolean;
}) {
  if (!(writeView && openPanel === "click-steps")) {
    return null;
  }
  return <ClickStepsPanel />;
}

/** The Notes row opens the selected slide's notes dialog, not a panel. */
export interface NotesRowControls {
  onToggle: () => void;
  open: boolean;
}

/**
 * Selected tab uses the same surface lift as the open deck: a light tint in
 * light mode, a white tint in dark mode. Hover stays the quieter step, and
 * the selected tab keeps its lift while the pointer is on it.
 */
export const VIEW_TOGGLE_CLASSES =
  "flex-1 text-muted-foreground hover:bg-surface-hover hover:text-foreground aria-pressed:bg-surface-active data-[state=on]:bg-surface-active data-[state=on]:text-foreground data-[state=on]:hover:bg-surface-active";

/** Which editor view is showing: the markdown text or the slide layout. */
export type WriteViewMode = "editor" | "layout";

/**
 * The deck's own actions, which used to live in the top bar: switching
 * between Write and Layout, creating a deck, and presenting (shown in the
 * Layout view's toolbar). Edits save on their own, so there is no Save.
 */
export interface DeckActionsControls {
  /** A new deck is being created. */
  creatingDeck: boolean;
  /**
   * True while the deck has no markdown sections and no slides: Layout
   * arranges sections, so there is nothing to open it for yet.
   */
  layoutLocked: boolean;
  /** Creates an empty deck. */
  onNewDeck: () => void | Promise<void>;
  /** Creates a deck from a template (see lib/deck-templates.ts). */
  onNewDeckFromTemplate: (templateId: string) => void | Promise<void>;
  onPresent: () => void;
  onViewModeChange: (next: WriteViewMode) => void;
  presenting: boolean;
  viewMode: WriteViewMode;
}

interface DeckSidebarProps {
  actions: DeckActionsControls;
  activeDeckId: string | null;
  decks: Deck[];
  /** Without these there is no Notes row (there are no slides to annotate). */
  notes?: NotesRowControls;
  onAddElement?: (element: Omit<CanvasBox, "id">) => void;
  onDeleteAllDecks?: () => void | Promise<void>;
  onDeleteDeck: (id: string) => void | Promise<void>;
  onRenameDeck: (id: string, newTitle: string) => void;
  onSelectDeck: (id: string) => void;
  /** The animated slide background, chosen from the Shaders row. */
  shaderControls: ShadersPanelControls;
  showElementActions?: boolean;
  /** The deck's slide transition, chosen from the Transitions row. */
  transitionControls: TransitionsPanelControls;
  /** State and actions for the typography panel opened from the Fonts row. */
  typesetControls: TypesetPanelControls;
  /** Uploaded TSX widgets; without these there is no Widgets row. */
  widgets?: WidgetsPanelControls;
}

/** Write / Layout switch, in the 36px header row every editor column has. */
function ViewSwitch({
  layoutLocked,
  onChange,
  value,
}: {
  layoutLocked: boolean;
  onChange: (next: WriteViewMode) => void;
  value: WriteViewMode;
}) {
  return (
    <div className="flex h-9 shrink-0 items-center border-b px-2">
      <ToggleGroup
        aria-label="Editor view"
        className="w-full"
        onValueChange={(next) => {
          if (next === "editor" || (next === "layout" && !layoutLocked)) {
            onChange(next);
          }
        }}
        size="sm"
        type="single"
        value={value}
        variant="outline"
      >
        <ToggleGroupItem className={VIEW_TOGGLE_CLASSES} value="editor">
          Write
        </ToggleGroupItem>
        {/* Locked until the markdown has a section; the empty editor's
            placeholder says how to get one. */}
        <ToggleGroupItem
          className={VIEW_TOGGLE_CLASSES}
          disabled={layoutLocked}
          value="layout"
        >
          Layout
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}

/** Leaving the Fonts panel drops any font still being previewed. */
function stopFontPreview(
  openPanel: SidebarPanel | null,
  controls: TypesetPanelControls
) {
  if (openPanel === "fonts") {
    controls.onPreview(null);
  }
}

/** The deck whose settings panel is open, if that panel is open. */
function getSettingsDeck(
  decks: Deck[],
  openPanel: SidebarPanel | null,
  settingsDeckId: string | null
): Deck | undefined {
  if (openPanel !== "deck") {
    return;
  }
  return decks.find((deck) => deck.id === settingsDeckId);
}

/**
 * A deck in the list: click its name to open it, or its chevron to open its
 * settings beside the sidebar (rename, delete), like the Fonts row.
 */
function DeckListItem({
  active,
  deck,
  onSelect,
  onToggleSettings,
  settingsOpen,
}: {
  active: boolean;
  deck: Deck;
  onSelect: () => void;
  onToggleSettings: () => void;
  settingsOpen: boolean;
}) {
  const itemClasses = active
    ? "border-foreground/20 bg-surface-active"
    : "hover:bg-surface-hover";
  const titleClasses = active
    ? "text-foreground"
    : "text-muted-foreground hover:text-foreground";
  return (
    <li>
      <Item
        className={`gap-1 p-0.5 transition-colors ${itemClasses}`}
        size="xs"
        variant="outline"
      >
        <ItemContent className="min-w-0">
          <button
            aria-current={active ? "true" : undefined}
            className={`w-full truncate rounded-md px-2 py-0.5 text-left text-xs transition-colors ${titleClasses}`}
            onClick={onSelect}
            type="button"
          >
            <ItemTitle className="w-full max-w-full font-normal text-xs">
              {deck.title}
            </ItemTitle>
          </button>
        </ItemContent>
        <ItemActions>
          <Button
            aria-controls={DECK_SETTINGS_PANEL_ID}
            aria-expanded={settingsOpen}
            aria-label={`${settingsOpen ? "Close" : "Open"} ${deck.title} settings`}
            className="shrink-0 text-muted-foreground"
            onClick={onToggleSettings}
            size="icon-xs"
            variant="ghost"
          >
            <CaretRightIcon
              className={`transition-transform ${settingsOpen ? "rotate-180" : ""}`}
              size={12}
            />
          </Button>
        </ItemActions>
      </Item>
    </li>
  );
}

function getCurrentTargetKey(
  target: KeybindDialogTarget | null,
  keybinds: NavigationKeybinds
): string | null {
  if (target === "nextKey") {
    return keybinds.nextKey;
  }
  if (target === "prevKey") {
    return keybinds.prevKey;
  }
  return null;
}

function hasNavigationKeyConflict(
  target: KeybindDialogTarget | null,
  pendingKey: string | null,
  keybinds: NavigationKeybinds
): boolean {
  if (!pendingKey) {
    return false;
  }
  if (target === "nextKey") {
    return pendingKey === keybinds.prevKey;
  }
  if (target === "prevKey") {
    return pendingKey === keybinds.nextKey;
  }
  return false;
}

function withUpdatedNavigationKey(
  target: KeybindDialogTarget,
  pendingKey: string,
  keybinds: NavigationKeybinds
): NavigationKeybinds {
  if (target === "nextKey") {
    return {
      ...keybinds,
      nextKey: pendingKey,
    };
  }

  return {
    ...keybinds,
    prevKey: pendingKey,
  };
}

/**
 * Creates a deck: the same size and shape as the deck rows, with + where
 * they have a chevron, in the default (filled) button colours. While the
 * deck is being created it says so, with a spinner in place of the +.
 */
function NewDeckButton({
  atDeckLimit,
  creating,
  onNewDeck,
}: {
  atDeckLimit: boolean;
  creating: boolean;
  onNewDeck: () => void | Promise<void>;
}) {
  return (
    <Item
      asChild
      className="gap-1 border-primary bg-primary p-0.5 text-primary-foreground transition-colors hover:bg-primary/80 disabled:pointer-events-none disabled:opacity-50"
      size="xs"
      variant="outline"
    >
      <button
        disabled={atDeckLimit || creating}
        onClick={() => {
          onNewDeck();
        }}
        title={atDeckLimit ? DECK_LIMIT_MESSAGE : undefined}
        type="button"
      >
        <ItemContent className="min-w-0">
          <ItemTitle className="w-full max-w-full truncate px-2 py-0.5 font-medium text-xs">
            {creating ? "Creating Deck" : "Create New Deck"}
          </ItemTitle>
        </ItemContent>
        <ItemActions>
          <span className="flex size-6 shrink-0 items-center justify-center">
            {creating ? <Spinner className="size-3" /> : <PlusIcon size={12} />}
          </span>
        </ItemActions>
      </button>
    </Item>
  );
}

/** Says why Create New Deck is disabled once the account hits the cap. */
function DeckLimitNote({ atLimit }: { atLimit: boolean }) {
  if (!atLimit) {
    return null;
  }
  return (
    <p className="px-1 pt-1.5 text-[10px] text-muted-foreground leading-snug">
      {DECK_LIMIT_MESSAGE}
    </p>
  );
}

/**
 * The Write view's "Delete All Decks" row, last in the list, under Editor
 * Themes. It only opens the confirm dialog. Row-sized, in the Button
 * destructive variant's colours.
 */
function DeleteAllDecksRow({
  canDelete,
  deckCount,
  deleting,
  onClick,
  viewMode,
}: {
  /** False when the page passes no delete-all handler. */
  canDelete: boolean;
  deckCount: number;
  deleting: boolean;
  onClick: () => void;
  viewMode: WriteViewMode;
}) {
  if (!canDelete || viewMode !== "editor") {
    return null;
  }
  const disabled = deckCount === 0 || deleting;
  return (
    <Item
      asChild
      className="mt-1 gap-1 border-transparent bg-destructive/10 p-0.5 text-destructive transition-colors hover:bg-destructive/20 focus-visible:ring-destructive/20 disabled:pointer-events-none disabled:opacity-50 dark:bg-destructive/20 dark:focus-visible:ring-destructive/40 dark:hover:bg-destructive/30"
      size="xs"
      variant="outline"
    >
      <button disabled={disabled} onClick={onClick} type="button">
        <ItemContent className="min-w-0">
          <ItemTitle className="w-full max-w-full truncate px-2 py-0.5 font-medium text-xs">
            Delete All Decks
          </ItemTitle>
        </ItemContent>
        <ItemActions>
          <span className="flex size-6 shrink-0 items-center justify-center">
            <TrashIcon size={12} />
          </span>
        </ItemActions>
      </button>
    </Item>
  );
}

/**
 * The Write view's "Editor Themes" row, just above Delete All Decks. Themes
 * colour the markdown editor, which only Write has, so Layout hides it.
 */
function EditorThemesRow({
  onToggle,
  open,
  viewMode,
}: {
  onToggle: () => void;
  open: boolean;
  viewMode: WriteViewMode;
}) {
  if (viewMode !== "editor") {
    return null;
  }
  return (
    <PanelToggleRow
      label="Editor Themes"
      onToggle={onToggle}
      open={open}
      panelId={THEMES_PANEL_ID}
    />
  );
}

export function DeckSidebar({
  actions,
  decks,
  activeDeckId,
  onAddElement,
  onDeleteAllDecks,
  onSelectDeck,
  onDeleteDeck,
  onRenameDeck,
  notes,
  widgets,
  showElementActions = false,
  shaderControls,
  typesetControls,
  transitionControls,
}: DeckSidebarProps) {
  const [deleteTarget, setDeleteTarget] = useState<Deck | null>(null);
  const [deleteAllDecksDialogOpen, setDeleteAllDecksDialogOpen] =
    useState(false);
  const [deletingAllDecks, setDeletingAllDecks] = useState(false);
  const [separatorDialogOpen, setSeparatorDialogOpen] = useState(false);
  const [imageDialogOpen, setImageDialogOpen] = useState(false);
  const [imageUrlValue, setImageUrlValue] = useState("");
  const [youtubeDialogOpen, setYoutubeDialogOpen] = useState(false);
  const [youtubeUrlValue, setYoutubeUrlValue] = useState("");
  const [twitterDialogOpen, setTwitterDialogOpen] = useState(false);
  const [twitterUrlValue, setTwitterUrlValue] = useState("");
  const [textDialogOpen, setTextDialogOpen] = useState(false);
  const [textValue, setTextValue] = useState("");
  const [emojiDialogOpen, setEmojiDialogOpen] = useState(false);
  const [shapeDialogOpen, setShapeDialogOpen] = useState(false);
  const [shapeType, setShapeType] = useState<ShapeType>("rect");
  const [shapeColor, setShapeColor] = useState("#84cc16");
  const [urlQrDialogOpen, setUrlQrDialogOpen] = useState(false);
  const [urlQrValue, setUrlQrValue] = useState("");
  const account = useAccountActions();
  const [navigationKeybinds, setNavigationKeybinds] =
    useState<NavigationKeybinds>(DEFAULT_NAVIGATION_KEYBINDS);
  const [openPanel, setOpenPanel] = useState<SidebarPanel | null>(() =>
    showElementActions && widgets?.openOnMount ? "widgets" : null
  );
  // The sidebar stays mounted across Write / Layout. On a switch, a panel
  // the new view has no row for closes; Fonts and deck settings stay open.
  const [panelViewMode, setPanelViewMode] = useState(actions.viewMode);
  if (panelViewMode !== actions.viewMode) {
    setPanelViewMode(actions.viewMode);
    setOpenPanel((panel) => (panelStaysOpenAcrossViews(panel) ? panel : null));
  }
  // "Go to slide & upload" in Write's preview switches to Layout and asks
  // for the Widgets panel.
  const openWidgetsRequested =
    showElementActions && Boolean(widgets?.openOnMount);
  useEffect(() => {
    if (openWidgetsRequested) {
      setOpenPanel("widgets");
    }
  }, [openWidgetsRequested]);
  // Which deck's settings panel is open, when openPanel is "deck".
  const [settingsDeckId, setSettingsDeckId] = useState<string | null>(null);
  const [keybindDialogOpen, setKeybindDialogOpen] = useState(false);
  const [keybindDialogTarget, setKeybindDialogTarget] =
    useState<KeybindDialogTarget | null>(null);
  const [pendingKeybindValue, setPendingKeybindValue] = useState<string | null>(
    null
  );
  const [keybindDialogError, setKeybindDialogError] = useState<string | null>(
    null
  );
  useEffect(() => {
    setNavigationKeybinds(loadNavigationKeybinds());
  }, []);

  const updateNavigationKeybinds = useCallback((next: NavigationKeybinds) => {
    setNavigationKeybinds(next);
    saveNavigationKeybinds(next);
  }, []);

  useEffect(() => {
    if (!(keybindDialogOpen && keybindDialogTarget)) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();

      if (event.key === "Escape") {
        setKeybindDialogOpen(false);
        setKeybindDialogTarget(null);
        setPendingKeybindValue(null);
        setKeybindDialogError(null);
        return;
      }

      if (!canUseAsNavigationKey(event.key)) {
        setKeybindDialogError("That key cannot be used for navigation.");
        return;
      }

      const nextKey = normalizeNavigationKey(event.key);
      setPendingKeybindValue(nextKey);
      if (
        (keybindDialogTarget === "nextKey" &&
          nextKey === navigationKeybinds.prevKey) ||
        (keybindDialogTarget === "prevKey" &&
          nextKey === navigationKeybinds.nextKey)
      ) {
        setKeybindDialogError("Next and previous must be different keys.");
        return;
      }
      setKeybindDialogError(null);
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [keybindDialogOpen, keybindDialogTarget, navigationKeybinds]);

  const currentTargetKey = getCurrentTargetKey(
    keybindDialogTarget,
    navigationKeybinds
  );
  const hasPendingConflict = hasNavigationKeyConflict(
    keybindDialogTarget,
    pendingKeybindValue,
    navigationKeybinds
  );

  const canSavePendingKeybind = Boolean(
    keybindDialogTarget &&
      pendingKeybindValue &&
      currentTargetKey &&
      pendingKeybindValue !== currentTargetKey &&
      !hasPendingConflict &&
      !keybindDialogError
  );

  function savePendingKeybind() {
    if (!(keybindDialogTarget && pendingKeybindValue && currentTargetKey)) {
      return;
    }
    if (pendingKeybindValue === currentTargetKey) {
      setKeybindDialogError("Choose a different key before saving.");
      return;
    }
    if (
      hasNavigationKeyConflict(
        keybindDialogTarget,
        pendingKeybindValue,
        navigationKeybinds
      )
    ) {
      setKeybindDialogError("Next and previous must be different keys.");
      return;
    }

    updateNavigationKeybinds(
      withUpdatedNavigationKey(
        keybindDialogTarget,
        pendingKeybindValue,
        navigationKeybinds
      )
    );

    setKeybindDialogOpen(false);
    setKeybindDialogTarget(null);
    setPendingKeybindValue(null);
    setKeybindDialogError(null);
  }

  async function handleDeleteAllDecks() {
    if (!onDeleteAllDecks || deletingAllDecks || decks.length === 0) {
      return;
    }
    setDeletingAllDecks(true);
    try {
      await onDeleteAllDecks();
      setDeleteAllDecksDialogOpen(false);
    } finally {
      setDeletingAllDecks(false);
    }
  }

  const elementsPanelOpen = openPanel === "elements" && showElementActions;
  const widgetsPanelOpen =
    openPanel === "widgets" && showElementActions && Boolean(widgets);
  // Presenter tools need a saved deck: the notes window and QR use its id.
  const presenterPanelOpen = openPanel === "presenter" && Boolean(activeDeckId);
  const writeView = actions.viewMode === "editor";
  const templatesPanelOpen = writeView && openPanel === "templates";
  // The server enforces the cap; this only saves a pointless request.
  const atDeckLimit = decks.length >= MAX_DECKS_PER_USER;

  function togglePanel(panel: SidebarPanel) {
    stopFontPreview(openPanel, typesetControls);
    setOpenPanel(openPanel === panel ? null : panel);
  }

  /** Opens one deck's settings, or closes them if that deck's are open. */
  function toggleDeckSettings(deckId: string) {
    const closing = openPanel === "deck" && settingsDeckId === deckId;
    stopFontPreview(openPanel, typesetControls);
    setSettingsDeckId(deckId);
    setOpenPanel(closing ? null : "deck");
  }

  const settingsDeck = getSettingsDeck(decks, openPanel, settingsDeckId);

  const deckList = (
    <ul className="flex flex-col gap-1">
      {decks.map((deck) => (
        <DeckListItem
          active={deck.id === activeDeckId}
          deck={deck}
          key={deck.id}
          onSelect={() => onSelectDeck(deck.id)}
          onToggleSettings={() => toggleDeckSettings(deck.id)}
          settingsOpen={settingsDeck?.id === deck.id}
        />
      ))}
    </ul>
  );

  return (
    <>
      <aside className="flex h-full w-48 shrink-0 flex-col border-r">
        <ViewSwitch
          layoutLocked={actions.layoutLocked}
          onChange={actions.onViewModeChange}
          value={actions.viewMode}
        />
        <div className="px-2 pt-2">
          <NewDeckButton
            atDeckLimit={atDeckLimit}
            creating={actions.creatingDeck}
            onNewDeck={actions.onNewDeck}
          />
          <DeckLimitNote atLimit={atDeckLimit} />
        </div>
        <div className="no-scrollbar min-h-0 flex-1 overflow-auto px-2 pt-1 pb-2">
          {deckList}
        </div>

        <div className="border-t px-2 py-2">
          <div className="pb-2">
            {/* Layout's rows or Templates, then Fonts (both views), then
                Write's Editor Themes and, last, Delete All Decks. */}
            {showElementActions && (
              <>
                <PanelToggleRow
                  label="Elements"
                  onToggle={() => togglePanel("elements")}
                  open={elementsPanelOpen}
                  panelId={ELEMENTS_PANEL_ID}
                />
                {widgets && (
                  <PanelToggleRow
                    label="Widgets"
                    onToggle={() => togglePanel("widgets")}
                    open={widgetsPanelOpen}
                    panelId={WIDGETS_PANEL_ID}
                  />
                )}
                <PanelToggleRow
                  label="Navigation Keybinds"
                  onToggle={() => togglePanel("keybinds")}
                  open={openPanel === "keybinds"}
                  panelId={NAVIGATION_KEYBINDS_PANEL_ID}
                />
                {notes && (
                  <PanelToggleRow
                    label="Notes"
                    onToggle={notes.onToggle}
                    open={notes.open}
                    panelId={NOTES_DIALOG_ID}
                  />
                )}
                {activeDeckId && (
                  <PanelToggleRow
                    label="Presenter"
                    onToggle={() => togglePanel("presenter")}
                    open={presenterPanelOpen}
                    panelId={PRESENTER_PANEL_ID}
                  />
                )}
                <PanelToggleRow
                  label="Transitions"
                  onToggle={() => togglePanel("transitions")}
                  open={openPanel === "transitions"}
                  panelId={TRANSITIONS_PANEL_ID}
                />
                <PanelToggleRow
                  label="Shaders"
                  onToggle={() => togglePanel("shaders")}
                  open={openPanel === "shaders"}
                  panelId={SHADERS_PANEL_ID}
                />
              </>
            )}
            {/* Writing from an example is a Write-view job, so Layout
                hides these. */}
            {writeView && (
              <>
                <PanelToggleRow
                  label="Templates"
                  onToggle={() => togglePanel("templates")}
                  open={templatesPanelOpen}
                  panelId={TEMPLATES_PANEL_ID}
                />
                <PanelToggleRow
                  label="Click Steps"
                  onToggle={() => togglePanel("click-steps")}
                  open={openPanel === "click-steps"}
                  panelId={CLICK_STEPS_PANEL_ID}
                />
              </>
            )}
            <PanelToggleRow
              label="Fonts"
              onToggle={() => togglePanel("fonts")}
              open={openPanel === "fonts"}
              panelId={TYPESET_PANEL_ID}
            />
            <EditorThemesRow
              onToggle={() => togglePanel("themes")}
              open={openPanel === "themes"}
              viewMode={actions.viewMode}
            />
            <DeleteAllDecksRow
              canDelete={Boolean(onDeleteAllDecks)}
              deckCount={decks.length}
              deleting={deletingAllDecks}
              onClick={() => {
                setDeleteAllDecksDialogOpen(true);
              }}
              viewMode={actions.viewMode}
            />
          </div>
          <div className="-mx-2 mt-2 border-t pt-2">
            <div className="px-2">
              <AccountMenu
                onDeleteAccount={() => account.onDeleteDialogOpenChange(true)}
                onSignOut={account.signOut}
                sessionUser={account.sessionUser}
                signingOut={account.signingOut}
              />
            </div>
          </div>
        </div>
      </aside>

      {elementsPanelOpen && (
        <ElementsPanel
          onAddPageNumber={() =>
            onAddElement?.({
              kind: "page-number",
              x: 80,
              y: 88,
              w: 18,
              h: 10,
            })
          }
          onAddTimer={() =>
            onAddElement?.({
              kind: "timer",
              x: 2,
              y: 88,
              w: 18,
              h: 10,
            })
          }
          onOpenEmoji={() => setEmojiDialogOpen(true)}
          onOpenImage={() => {
            setImageUrlValue("");
            setImageDialogOpen(true);
          }}
          onOpenSeparator={() => setSeparatorDialogOpen(true)}
          onOpenShape={() => setShapeDialogOpen(true)}
          onOpenText={() => {
            setTextValue("");
            setTextDialogOpen(true);
          }}
          onOpenTwitter={() => {
            setTwitterUrlValue("");
            setTwitterDialogOpen(true);
          }}
          onOpenUrlQr={() => {
            setUrlQrValue("");
            setUrlQrDialogOpen(true);
          }}
          onOpenYoutube={() => {
            setYoutubeUrlValue("");
            setYoutubeDialogOpen(true);
          }}
        />
      )}

      {widgetsPanelOpen && widgets && <WidgetsPanel controls={widgets} />}

      {presenterPanelOpen && activeDeckId && (
        <PresenterPanel deckId={activeDeckId} />
      )}

      {templatesPanelOpen && (
        <TemplatesPanel
          atDeckLimit={atDeckLimit}
          onUseTemplate={actions.onNewDeckFromTemplate}
        />
      )}

      {/* Switching to Layout closes it, like every Write-only panel. */}
      <ThemesPanel open={openPanel === "themes"} />

      {/* Only Layout has the row; switching to Write closes the panel. */}
      <ShadersPanel controls={shaderControls} open={openPanel === "shaders"} />

      {openPanel === "keybinds" && (
        <NavigationKeybindsPanel
          nextKey={navigationKeybinds.nextKey}
          onSetNextKey={() => {
            setKeybindDialogTarget("nextKey");
            setPendingKeybindValue(navigationKeybinds.nextKey);
            setKeybindDialogError(null);
            setKeybindDialogOpen(true);
          }}
          onSetPrevKey={() => {
            setKeybindDialogTarget("prevKey");
            setPendingKeybindValue(navigationKeybinds.prevKey);
            setKeybindDialogError(null);
            setKeybindDialogOpen(true);
          }}
          prevKey={navigationKeybinds.prevKey}
        />
      )}

      {settingsDeck && (
        <DeckSettingsPanel
          deck={settingsDeck}
          key={settingsDeck.id}
          onDelete={() => setDeleteTarget(settingsDeck)}
          onRename={(title) => onRenameDeck(settingsDeck.id, title)}
        />
      )}

      <ClickStepsPanelSlot openPanel={openPanel} writeView={writeView} />

      {openPanel === "fonts" && <TypesetPanel controls={typesetControls} />}

      {openPanel === "transitions" && (
        <TransitionsPanel controls={transitionControls} />
      )}

      <DeckSidebarDialogs
        canSavePendingKeybind={canSavePendingKeybind}
        decksLength={decks.length}
        deleteAccountDialogOpen={account.deleteDialogOpen}
        deleteAccountError={account.deleteError}
        deleteAllDecksDialogOpen={deleteAllDecksDialogOpen}
        deleteTarget={deleteTarget}
        deletingAccount={account.deleting}
        deletingAllDecks={deletingAllDecks}
        emojiDialogOpen={emojiDialogOpen}
        formatNavigationKeyLabel={formatNavigationKeyLabel}
        handleDeleteAccount={account.deleteAccount}
        handleDeleteAllDecks={handleDeleteAllDecks}
        imageDialogOpen={imageDialogOpen}
        imageUrlValue={imageUrlValue}
        keybindDialogError={keybindDialogError}
        keybindDialogOpen={keybindDialogOpen}
        keybindDialogTarget={keybindDialogTarget}
        navigationNextKey={navigationKeybinds.nextKey}
        navigationPrevKey={navigationKeybinds.prevKey}
        onAddElement={(element) => onAddElement?.(element)}
        onDeleteAccountDialogOpenChange={account.onDeleteDialogOpenChange}
        onDeleteAllDecksDialogOpenChange={setDeleteAllDecksDialogOpen}
        onDeleteDeck={() => {
          if (deleteTarget) {
            onDeleteDeck(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
        onDeleteTargetOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        onEmojiDialogOpenChange={setEmojiDialogOpen}
        onImageDialogOpenChange={setImageDialogOpen}
        onImageUrlChange={setImageUrlValue}
        onKeybindDialogOpenChange={(open) => {
          setKeybindDialogOpen(open);
          if (!open) {
            setKeybindDialogTarget(null);
            setPendingKeybindValue(null);
            setKeybindDialogError(null);
          }
        }}
        onResetKeybinds={() => {
          updateNavigationKeybinds(DEFAULT_NAVIGATION_KEYBINDS);
          if (keybindDialogTarget === "prevKey") {
            setPendingKeybindValue(DEFAULT_NAVIGATION_KEYBINDS.prevKey);
          } else if (keybindDialogTarget === "nextKey") {
            setPendingKeybindValue(DEFAULT_NAVIGATION_KEYBINDS.nextKey);
          }
          setKeybindDialogError(null);
        }}
        onSavePendingKeybind={savePendingKeybind}
        onSeparatorDialogOpenChange={setSeparatorDialogOpen}
        onShapeColorChange={setShapeColor}
        onShapeDialogOpenChange={setShapeDialogOpen}
        onShapeTypeChange={setShapeType}
        onTextDialogOpenChange={setTextDialogOpen}
        onTextValueChange={setTextValue}
        onTwitterDialogOpenChange={setTwitterDialogOpen}
        onTwitterUrlChange={setTwitterUrlValue}
        onUrlQrDialogOpenChange={setUrlQrDialogOpen}
        onUrlQrValueChange={setUrlQrValue}
        onYoutubeDialogOpenChange={setYoutubeDialogOpen}
        onYoutubeUrlChange={setYoutubeUrlValue}
        pendingKeybindValue={pendingKeybindValue}
        separatorDialogOpen={separatorDialogOpen}
        shapeColor={shapeColor}
        shapeDialogOpen={shapeDialogOpen}
        shapeType={shapeType}
        textDialogOpen={textDialogOpen}
        textValue={textValue}
        twitterDialogOpen={twitterDialogOpen}
        twitterUrlValue={twitterUrlValue}
        urlQrDialogOpen={urlQrDialogOpen}
        urlQrValue={urlQrValue}
        youtubeDialogOpen={youtubeDialogOpen}
        youtubeUrlValue={youtubeUrlValue}
      />
    </>
  );
}
