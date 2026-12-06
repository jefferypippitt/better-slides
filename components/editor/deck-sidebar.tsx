"use client";

import { CaretRightIcon, PlusIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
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
  TRANSITIONS_PANEL_ID,
  TransitionsPanel,
  type TransitionsPanelControls,
} from "@/components/editor/sidebar/transitions-panel";
import {
  TYPESET_PANEL_ID,
  TypesetPanel,
  type TypesetPanelControls,
} from "@/components/editor/sidebar/typeset-panel";
import { UserMenu } from "@/components/editor/sidebar/user-menu";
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { authClient, signOut as authSignOut } from "@/lib/auth-client";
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
  | "deck";

/** The Notes row opens the selected slide's notes dialog, not a panel. */
export interface NotesRowControls {
  onToggle: () => void;
  open: boolean;
}

/** Makes the selected view obvious; the outline toggle alone is faint. */
export const VIEW_TOGGLE_CLASSES =
  "flex-1 text-muted-foreground data-[state=on]:bg-accent data-[state=on]:text-foreground";

/** Which editor view is showing: the markdown text or the slide layout. */
export type WriteViewMode = "editor" | "layout";

/**
 * The deck's own actions, which used to live in the top bar: switching
 * between Write and Layout, creating a deck, and presenting (shown in the
 * Layout view's toolbar). Edits save on their own, so there is no Save.
 */
export interface DeckActionsControls {
  onNewDeck: () => void | Promise<void>;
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
  onChange,
  value,
}: {
  onChange: (next: WriteViewMode) => void;
  value: WriteViewMode;
}) {
  return (
    <div className="flex h-9 shrink-0 items-center border-b px-2">
      <ToggleGroup
        aria-label="Editor view"
        className="w-full"
        onValueChange={(next) => {
          if (next === "editor" || next === "layout") {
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
        <ToggleGroupItem className={VIEW_TOGGLE_CLASSES} value="layout">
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
    ? "border-accent/50 bg-accent/60"
    : "hover:bg-accent/30";
  const titleClasses = active
    ? "text-accent-foreground"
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
  const [signingOut, setSigningOut] = useState(false);
  const [deleteAccountDialogOpen, setDeleteAccountDialogOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState<string | null>(
    null
  );
  const [navigationKeybinds, setNavigationKeybinds] =
    useState<NavigationKeybinds>(DEFAULT_NAVIGATION_KEYBINDS);
  const [openPanel, setOpenPanel] = useState<SidebarPanel | null>(null);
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
  const [sessionUser, setSessionUser] = useState<{
    email?: string;
    name?: string;
    image?: string | null;
  } | null>(null);

  useEffect(() => {
    authClient
      .getSession()
      .then((result) => {
        setSessionUser(result.data?.user ?? null);
      })
      .catch(() => {
        setSessionUser(null);
      });
  }, []);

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

  async function handleSignOut() {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    try {
      await authSignOut();
      window.location.href = "/sign-in";
    } finally {
      setSigningOut(false);
    }
  }

  async function handleDeleteAccount() {
    if (deletingAccount) {
      return;
    }
    setDeletingAccount(true);
    setDeleteAccountError(null);

    try {
      const result = await authClient.deleteUser();
      if (result.error) {
        setDeleteAccountError(
          result.error.message || "Unable to delete account."
        );
        return;
      }
      window.location.href = "/sign-in";
    } catch {
      setDeleteAccountError("Unable to delete account.");
    } finally {
      setDeletingAccount(false);
    }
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
      {decks.length === 0 && (
        <li className="px-3 py-2 text-muted-foreground text-xs italic">
          No decks yet
        </li>
      )}
    </ul>
  );

  return (
    <>
      <aside className="flex h-full w-48 shrink-0 flex-col border-r">
        <ViewSwitch
          onChange={actions.onViewModeChange}
          value={actions.viewMode}
        />
        {/* Same size and shape as the deck rows below, with + where they
            have a chevron, in the default (filled) button colours. */}
        <div className="px-2 pt-2">
          <Item
            asChild
            className="gap-1 border-primary bg-primary p-0.5 text-primary-foreground transition-colors hover:bg-primary/80"
            size="xs"
            variant="outline"
          >
            <button
              onClick={() => {
                actions.onNewDeck();
              }}
              type="button"
            >
              <ItemContent className="min-w-0">
                <ItemTitle className="w-full max-w-full truncate px-2 py-0.5 font-medium text-xs">
                  Create New Deck
                </ItemTitle>
              </ItemContent>
              <ItemActions>
                <span className="flex size-6 shrink-0 items-center justify-center">
                  <PlusIcon size={12} />
                </span>
              </ItemActions>
            </button>
          </Item>
        </div>
        <div className="no-scrollbar min-h-0 flex-1 overflow-auto px-2 pt-1 pb-2">
          {deckList}
        </div>

        <div className="border-t px-2 py-2">
          <div className="pb-2">
            {/* The text view keeps only Fonts, whose changes show in its
                preview; everything else belongs to Layout and presenting. */}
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
              </>
            )}
            <PanelToggleRow
              label="Fonts"
              onToggle={() => togglePanel("fonts")}
              open={openPanel === "fonts"}
              panelId={TYPESET_PANEL_ID}
            />
            {showElementActions && (
              <PanelToggleRow
                label="Transitions"
                onToggle={() => togglePanel("transitions")}
                open={openPanel === "transitions"}
                panelId={TRANSITIONS_PANEL_ID}
              />
            )}
          </div>
          <div className="-mx-2 mt-2 border-t pt-2">
            <UserMenu
              onDeleteAccount={() => {
                setDeleteAccountDialogOpen(true);
              }}
              onSignOut={handleSignOut}
              sessionUser={sessionUser}
              signingOut={signingOut}
            />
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

      {openPanel === "fonts" && <TypesetPanel controls={typesetControls} />}

      {openPanel === "transitions" && (
        <TransitionsPanel controls={transitionControls} />
      )}

      <DeckSidebarDialogs
        canSavePendingKeybind={canSavePendingKeybind}
        decksLength={decks.length}
        deleteAccountDialogOpen={deleteAccountDialogOpen}
        deleteAccountError={deleteAccountError}
        deleteAllDecksDialogOpen={deleteAllDecksDialogOpen}
        deleteTarget={deleteTarget}
        deletingAccount={deletingAccount}
        deletingAllDecks={deletingAllDecks}
        emojiDialogOpen={emojiDialogOpen}
        formatNavigationKeyLabel={formatNavigationKeyLabel}
        handleDeleteAccount={handleDeleteAccount}
        handleDeleteAllDecks={handleDeleteAllDecks}
        imageDialogOpen={imageDialogOpen}
        imageUrlValue={imageUrlValue}
        keybindDialogError={keybindDialogError}
        keybindDialogOpen={keybindDialogOpen}
        keybindDialogTarget={keybindDialogTarget}
        navigationNextKey={navigationKeybinds.nextKey}
        navigationPrevKey={navigationKeybinds.prevKey}
        onAddElement={(element) => onAddElement?.(element)}
        onDeleteAccountDialogOpenChange={(open) => {
          setDeleteAccountDialogOpen(open);
          if (!open) {
            setDeleteAccountError(null);
          }
        }}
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
