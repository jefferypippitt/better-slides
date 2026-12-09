"use client";

import { nanoid } from "nanoid";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import type { ComponentType } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { DeckActionsControls } from "@/components/editor/deck-sidebar";
import { DeckSidebar } from "@/components/editor/deck-sidebar";
import type { CanvasBox } from "@/components/editor/layout-canvas";
import type { ShadersPanelControls } from "@/components/editor/sidebar/shaders-panel";
import type { TransitionsPanelControls } from "@/components/editor/sidebar/transitions-panel";
import type {
  TypesetPanelControls,
  TypographyScope,
} from "@/components/editor/sidebar/typeset-panel";
import type { WidgetsPanelControls } from "@/components/editor/sidebar/widgets-panel";
import { useStyleDraft } from "@/components/editor/write/use-style-draft";
import {
  type EditorSubView,
  WriteEditorPane,
} from "@/components/editor/write/write-editor-pane";
import { WriteLayoutPane } from "@/components/editor/write/write-layout-pane";
import { WriteSpeakerNotesDialog } from "@/components/editor/write/write-speaker-notes-dialog";
import { builtinMdxComponentNames } from "@/components/mdx/mdx-components";
import { ThemeToggle } from "@/components/theme-toggle";
import { unwrapActionResult } from "@/lib/action-result";
import {
  DEFAULT_SHADER_SETTINGS,
  DEFAULT_SLIDE_SHADER,
  resolveSlideBackground,
  type ShaderSettings,
  type SlideShaderId,
} from "@/lib/deck-shaders";
import { getDeckTemplate } from "@/lib/deck-templates";
import {
  DEFAULT_SLIDE_TRANSITION,
  type SlideTransitionId,
} from "@/lib/deck-transitions";
import {
  DEFAULT_DECK_TYPOGRAPHY,
  type DeckTypography,
  isDefaultDeckTypography,
  normalizeTypographyOverride,
  resolveSlideTypography,
} from "@/lib/deck-typeset";
import type { Deck, SlideLayout } from "@/lib/decks";
import { DEFAULT_DECK_TITLE, EMPTY_DECK_MDX } from "@/lib/default-deck";
import { type MarkdownSection, parseMarkdownSections } from "@/lib/sections";
import {
  appendUnplacedSectionSlides,
  findSlideIndexForSection,
  findUnplacedSectionIds,
  generateSlidesFromSections,
  placeWidgetOnSlides,
} from "@/lib/slide-generation";
import { findMissingWidgetNames, WIDGET_BOX_SIZE } from "@/lib/widget-boxes";
import {
  createDeckAction,
  deleteDeckAction,
  listDecksAction,
  updateDeckAction,
  uploadDeckWidgetAction,
} from "@/server/actions/decks";

const MdxEditor = dynamic(
  () =>
    import("@/components/editor/mdx-editor").then((m) => ({
      default: m.MdxEditor,
    })),
  { ssr: false }
);

interface MdxEditorLikeProps {
  onChange: (value: string) => void;
  value: string;
}

const TRAILING_WHITESPACE_RE = /\s$/;
const NOTES_MAX_LENGTH = 1500;
/** Reset All always works on the whole deck, whatever slide is selected. */
const DECK_STYLE_TARGET = { kind: "deck" } as const;
/** How long slide edits (such as speaker notes) wait before saving. */
const SLIDES_SAVE_DELAY_MS = 400;
/** How long typing pauses before the markdown saves on its own. */
const MDX_SAVE_DELAY_MS = 800;

type SpeechRecognitionResultLike = ArrayLike<{ transcript: string }> & {
  isFinal?: boolean;
};

type SpeechRecognitionEventLike = Event & {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
};

type SpeechRecognitionErrorEventLike = Event & {
  error?: string;
};

interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructorLike = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructorLike | null {
  if (typeof window === "undefined") {
    return null;
  }
  const windowWithSpeech = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructorLike;
    webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
  };
  return (
    windowWithSpeech.SpeechRecognition ??
    windowWithSpeech.webkitSpeechRecognition ??
    null
  );
}

function newSlide(): SlideLayout {
  return { id: nanoid(), canvasLayout: [], speakerNotes: "" };
}

/**
 * The Shaders panel's state and actions, built like the Transitions panel's:
 * edits go into the shared style draft, saved with Fonts and Transitions.
 * slideLabel is set only while the panel edits one slide.
 */
function buildShaderControls({
  displayShader,
  displayShaderSettings,
  displaySlides,
  onScopeToDeck,
  savedSlides,
  slideLabel,
  slideOverride,
  slideSettings,
  style,
}: {
  displayShader: SlideShaderId;
  displayShaderSettings: ShaderSettings;
  displaySlides: SlideLayout[];
  onScopeToDeck: () => void;
  /** The slides as saved: Reset All clears the shaders they hold. */
  savedSlides: SlideLayout[];
  slideLabel: string | undefined;
  slideOverride: SlideShaderId | undefined;
  /** The selected slide's own playground settings, with its own shader. */
  slideSettings: ShaderSettings | undefined;
  style: ReturnType<typeof useStyleDraft>;
}): ShadersPanelControls {
  // A selected slide shows its own shader, or every slide's until it has one.
  const value = slideOverride ?? displayShader;
  const settings = slideOverride
    ? (slideSettings ?? DEFAULT_SHADER_SETTINGS)
    : displayShaderSettings;
  return {
    canApplyToAll: displaySlides.some((slide) => slide.shader),
    canResetAll:
      displayShader !== DEFAULT_SLIDE_SHADER ||
      displaySlides.some((slide) => slide.shader),
    draft: style.controls,
    onResetAll: () => {
      onScopeToDeck();
      style.edit(
        (current) => ({
          ...current,
          clearSlideShaders: savedSlides.some((slide) => slide.shader),
          shader: DEFAULT_SLIDE_SHADER,
          shaderSettings: DEFAULT_SHADER_SETTINGS,
        }),
        DECK_STYLE_TARGET
      );
    },
    // The shown look becomes every slide's: slides' own shaders are cleared.
    onApplyToAll: () => {
      onScopeToDeck();
      style.edit(
        (current) => ({
          ...current,
          clearSlideShaders: savedSlides.some((slide) => slide.shader),
          shader: value,
          shaderSettings: settings,
        }),
        DECK_STYLE_TARGET
      );
    },
    onChange: (next) =>
      style.edit((current) => ({
        ...current,
        shader: next,
        // A slide taking its first shader starts from what it showed.
        shaderSettings: current.shaderSettings ?? settings,
      })),
    // Tuning a slide that shows every slide's shader gives it its own copy.
    onSettingsChange: (changes) =>
      style.edit((current) => ({
        ...current,
        shader: value,
        shaderSettings: { ...settings, ...changes },
      })),
    settings,
    slideLabel,
    value,
  };
}

export default function WritePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [viewMode, setViewMode] = useState<"editor" | "layout">("editor");
  const [editorSubView, setEditorSubView] = useState<EditorSubView>("text");
  const [decks, setDecks] = useState<Deck[]>([]);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [mdx, setMdx] = useState(EMPTY_DECK_MDX);
  const [title, setTitle] = useState(DEFAULT_DECK_TITLE);
  const [slides, setSlides] = useState<SlideLayout[]>([]);
  const [deckWidgets, setDeckWidgets] = useState<Deck["widgets"]>([]);
  const [typographyPreview, setTypographyPreview] =
    useState<Partial<DeckTypography> | null>(null);
  const [typography, setTypography] = useState<DeckTypography>(
    DEFAULT_DECK_TYPOGRAPHY
  );
  const [transition, setTransition] = useState<SlideTransitionId>(
    DEFAULT_SLIDE_TRANSITION
  );
  const [shader, setShader] = useState<SlideShaderId>(DEFAULT_SLIDE_SHADER);
  const [shaderSettings, setShaderSettings] = useState<ShaderSettings>(
    DEFAULT_SHADER_SETTINGS
  );
  const [typographyScope, setTypographyScope] =
    useState<TypographyScope>("deck");
  const slideSaveTimersRef = useRef(
    new Map<string, ReturnType<typeof setTimeout>>()
  );
  // The slides a delayed slide-typography save sends: the latest ones, so a
  // save that fires after further edits (or an explicit save) is never stale.
  const latestSlidesRef = useRef<{
    deckId: string | null;
    slides: SlideLayout[];
  }>({ deckId: null, slides: [] });
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  // Open the Widgets panel when Layout next appears (from the Preview tab).
  const [openWidgetsPanelOnLayout, setOpenWidgetsPanelOnLayout] =
    useState(false);
  const [saving, setSaving] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [creatingDeck, setCreatingDeck] = useState(false);
  const [widgetUploading, setWidgetUploading] = useState(false);
  const [notesDialogOpen, setNotesDialogOpen] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [dictatingNotes, setDictatingNotes] = useState(false);
  const [notesSpeechError, setNotesSpeechError] = useState<string | null>(null);

  const initialLoadDone = useRef(false);
  // The draft markdown whose first save failed (deck limit, rate limit), so
  // autosave doesn't keep retrying it.
  const failedDraftMdxRef = useRef<string | null>(null);
  const widgetFileInputRef = useRef<HTMLInputElement>(null);
  const notesRecognitionRef = useRef<SpeechRecognitionInstanceLike | null>(
    null
  );

  const loadDeck = useCallback((deck: Deck) => {
    const deckTitle =
      deck.title.trim().length > 0 ? deck.title : DEFAULT_DECK_TITLE;
    setActiveDeckId(deck.id);
    // An empty deck stays empty; it doesn't fall back to the demo template.
    setMdx(deck.mdx);
    setTitle(deckTitle);
    setSlides(deck.slides);
    setDeckWidgets(deck.widgets);
    setTypography(deck.typography);
    setTransition(deck.transition);
    setShader(deck.shader);
    setShaderSettings(deck.shaderSettings);
    setTypographyPreview(null);
    setTypographyScope("deck");
    setActiveSlideIndex(0);
  }, []);

  useEffect(() => {
    if (initialLoadDone.current) {
      return;
    }
    initialLoadDone.current = true;
    const preferredDeckId = searchParams.get("deck");
    listDecksAction()
      .then((data) => {
        setDecks(data);
        if (data.length > 0) {
          const match = preferredDeckId
            ? data.find((d) => d.id === preferredDeckId)
            : undefined;
          loadDeck(match ?? data[0]);
        }
        if (preferredDeckId) {
          router.replace("/write", { scroll: false });
        }
      })
      .catch((_err: unknown) => {
        // ignore initial load errors
      });
  }, [loadDeck, router, searchParams]);

  useEffect(() => {
    setSpeechSupported(getSpeechRecognitionCtor() !== null);
  }, []);

  /**
   * Saves markdown typed in the last moment, before the autosave has run,
   * so switching or creating a deck never drops it.
   */
  function flushMdxSave() {
    const saved = decks.find((d) => d.id === activeDeckId);
    if (!(activeDeckId && saved) || saved.mdx === mdx) {
      return;
    }
    const deckId = activeDeckId;
    setDecks((prev) => prev.map((d) => (d.id === deckId ? { ...d, mdx } : d)));
    updateDeckAction(deckId, { mdx })
      .then(unwrapActionResult)
      .catch((err: unknown) => {
        toast.error(
          err instanceof Error ? err.message : "Failed to save deck."
        );
      });
  }

  function handleSelectDeck(id: string) {
    // The open deck is already loaded; reloading it would drop unsaved text.
    if (id === activeDeckId) {
      return;
    }
    style.guard(() => {
      flushMdxSave();
      const deck = decks.find((d) => d.id === id);
      if (deck) {
        loadDeck(deck);
      }
    });
  }

  /** Creates an empty deck, or a copy of the template with this id. */
  async function handleNewDeck(templateId?: string) {
    const template = templateId ? getDeckTemplate(templateId) : undefined;
    flushMdxSave();
    setCreatingDeck(true);
    try {
      const deck = unwrapActionResult(
        await createDeckAction(
          template
            ? { title: template.title, mdx: template.mdx }
            : { title: DEFAULT_DECK_TITLE, mdx: EMPTY_DECK_MDX }
        )
      );
      setDecks((prev) => [...prev, deck]);
      loadDeck(deck);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create deck."
      );
    } finally {
      setCreatingDeck(false);
    }
  }

  async function handleRenameDeck(id: string, newTitle: string) {
    try {
      // The server trims the name, so show what it stored.
      const { title: savedTitle } = unwrapActionResult(
        await updateDeckAction(id, { title: newTitle })
      );
      setDecks((prev) =>
        prev.map((d) => (d.id === id ? { ...d, title: savedTitle } : d))
      );
      if (id === activeDeckId) {
        setTitle(savedTitle);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to rename deck."
      );
    }
  }

  async function handleDeleteDeck(id: string) {
    await deleteDeckAction(id);
    setDecks((prev) => {
      const remaining = prev.filter((d) => d.id !== id);
      if (id === activeDeckId) {
        if (remaining.length > 0) {
          loadDeck(remaining[0]);
        } else {
          setActiveDeckId(null);
          setMdx(EMPTY_DECK_MDX);
          setTitle(DEFAULT_DECK_TITLE);
          setSlides([]);
          setDeckWidgets([]);
          setTypography(DEFAULT_DECK_TYPOGRAPHY);
          setTransition(DEFAULT_SLIDE_TRANSITION);
          setShader(DEFAULT_SLIDE_SHADER);
          setShaderSettings(DEFAULT_SHADER_SETTINGS);
          setActiveSlideIndex(0);
        }
      }
      return remaining;
    });
  }

  async function handleDeleteAllDecks() {
    const deckIds = decks.map((deck) => deck.id);
    if (deckIds.length === 0) {
      return;
    }

    await Promise.all(deckIds.map((id) => deleteDeckAction(id)));
    setDecks([]);
    setActiveDeckId(null);
    setMdx(EMPTY_DECK_MDX);
    setTitle(DEFAULT_DECK_TITLE);
    setSlides([]);
    setDeckWidgets([]);
    setTypography(DEFAULT_DECK_TYPOGRAPHY);
    setTransition(DEFAULT_SLIDE_TRANSITION);
    setShader(DEFAULT_SLIDE_SHADER);
    setShaderSettings(DEFAULT_SHADER_SETTINGS);
    setActiveSlideIndex(0);
  }

  const handleSave = useCallback(
    async (overrides?: { mdx?: string; slides?: SlideLayout[] }) => {
      const effectiveMdx = overrides?.mdx ?? mdx;
      const effectiveSlides = overrides?.slides ?? slides;
      setSaving(true);
      try {
        if (activeDeckId) {
          // Fonts and transition save on their own (Save in their panels), so
          // this never sends an older copy over a newer one.
          const updated = unwrapActionResult(
            await updateDeckAction(activeDeckId, {
              title,
              mdx: effectiveMdx,
              slides: effectiveSlides,
            })
          );
          setDecks((prev) =>
            prev.map((d) => (d.id === updated.id ? updated : d))
          );
          if (updated.id === activeDeckId) {
            setDeckWidgets(updated.widgets);
          }
        } else {
          const deck = unwrapActionResult(
            await createDeckAction({
              title,
              mdx: effectiveMdx,
              slides: effectiveSlides,
              typography,
              transition,
              shader,
              shaderSettings,
            })
          );
          setDecks((prev) => [...prev, deck]);
          setActiveDeckId(deck.id);
          setDeckWidgets(deck.widgets);
        }
      } catch (err) {
        // Autosave waits for the next edit before trying to create it again,
        // rather than retrying (and toasting) in a loop.
        if (!activeDeckId) {
          failedDraftMdxRef.current = effectiveMdx;
        }
        toast.error(
          err instanceof Error ? err.message : "Failed to save deck."
        );
      } finally {
        setSaving(false);
      }
    },
    [
      activeDeckId,
      slides,
      title,
      mdx,
      typography,
      transition,
      shader,
      shaderSettings,
    ]
  );

  // The markdown saves on its own once typing pauses, like slides, fonts and
  // transitions, so there is no Save button. Ctrl/Cmd+S still saves at once.
  useEffect(() => {
    if (!activeDeckId) {
      // A first deck that was never saved is created on its first edit;
      // waiting while it saves keeps fast typing from creating it twice.
      if (
        saving ||
        mdx === EMPTY_DECK_MDX ||
        mdx === failedDraftMdxRef.current
      ) {
        return;
      }
      const timer = setTimeout(() => {
        handleSave();
      }, MDX_SAVE_DELAY_MS);
      return () => clearTimeout(timer);
    }
    const saved = decks.find((deck) => deck.id === activeDeckId);
    if (!saved || saved.mdx === mdx) {
      return;
    }
    const deckId = activeDeckId;
    const timer = setTimeout(() => {
      updateDeckAction(deckId, { mdx })
        .then(unwrapActionResult)
        .then(() => {
          setDecks((prev) =>
            prev.map((deck) => (deck.id === deckId ? { ...deck, mdx } : deck))
          );
        })
        .catch((err: unknown) => {
          toast.error(
            err instanceof Error ? err.message : "Failed to save deck."
          );
        });
    }, MDX_SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [activeDeckId, decks, handleSave, mdx, saving]);

  // Sets and saves the deck's typography at once, for the Reset All buttons.
  // Trying fonts goes through the style draft instead, saved with Save. A
  // deck that has never been saved keeps it in state until its first save.
  function handleTypographyChange(next: DeckTypography) {
    setTypography(next);
    setTypographyPreview(null);
    if (!activeDeckId) {
      return;
    }
    const deckId = activeDeckId;
    setDecks((prev) =>
      prev.map((d) => (d.id === deckId ? { ...d, typography: next } : d))
    );
    updateDeckAction(deckId, { typography: next })
      .then(unwrapActionResult)
      .catch((err: unknown) => {
        toast.error(
          err instanceof Error ? err.message : "Failed to save typography."
        );
      });
  }

  useEffect(() => {
    latestSlidesRef.current = { deckId: activeDeckId, slides };
  }, [activeDeckId, slides]);

  // Sets and saves the deck's shader at once, with default playground
  // settings, for the Reset All buttons, the same way as the transition below.
  function handleShaderChange(next: SlideShaderId) {
    setShader(next);
    setShaderSettings(DEFAULT_SHADER_SETTINGS);
    if (!activeDeckId) {
      return;
    }
    const deckId = activeDeckId;
    setDecks((prev) =>
      prev.map((d) =>
        d.id === deckId
          ? { ...d, shader: next, shaderSettings: DEFAULT_SHADER_SETTINGS }
          : d
      )
    );
    updateDeckAction(deckId, {
      shader: next,
      shaderSettings: DEFAULT_SHADER_SETTINGS,
    })
      .then(unwrapActionResult)
      .catch((err: unknown) => {
        toast.error(
          err instanceof Error ? err.message : "Failed to save shader."
        );
      });
  }

  // Sets and saves the deck's transition at once, for the Reset All buttons.
  // A deck that has never been saved keeps it in state until its first save.
  function handleTransitionChange(next: SlideTransitionId) {
    if (next === transition) {
      return;
    }
    setTransition(next);
    if (!activeDeckId) {
      return;
    }
    const deckId = activeDeckId;
    setDecks((prev) =>
      prev.map((d) => (d.id === deckId ? { ...d, transition: next } : d))
    );
    updateDeckAction(deckId, { transition: next })
      .then(unwrapActionResult)
      .catch((err: unknown) => {
        toast.error(
          err instanceof Error ? err.message : "Failed to save transition."
        );
      });
  }

  // Speaker notes save on their own, debounced like typography, so the notes
  // window and phone show them without pressing Save. Only a change to an
  // existing slide's notes saves; loading or switching decks does not.
  const savedNotesRef = useRef<{
    deckId: string | null;
    notesBySlideId: Map<string, string>;
  } | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: scheduleSlidesSave is recreated every render; this only reacts to slide changes.
  useEffect(() => {
    const notesBySlideId = new Map(
      slides.map((slide) => [slide.id, slide.speakerNotes ?? ""])
    );
    const previous = savedNotesRef.current;
    savedNotesRef.current = { deckId: activeDeckId, notesBySlideId };
    if (!previous || previous.deckId !== activeDeckId) {
      return;
    }
    const notesChanged = slides.some((slide) => {
      const before = previous.notesBySlideId.get(slide.id);
      return before !== undefined && before !== (slide.speakerNotes ?? "");
    });
    if (notesChanged) {
      scheduleSlidesSave(slides);
    }
  }, [activeDeckId, slides]);

  // Speaker notes and the Reset All buttons save slides on their own, after a
  // short pause. It sends the deck's current slides, so unsaved layout edits
  // go with it.
  function scheduleSlidesSave(fallbackSlides: SlideLayout[]) {
    if (!activeDeckId) {
      return;
    }
    const deckId = activeDeckId;
    const timers = slideSaveTimersRef.current;
    clearTimeout(timers.get(deckId));
    async function saveSlides() {
      timers.delete(deckId);
      const latest = latestSlidesRef.current;
      const slidesToSave =
        latest.deckId === deckId ? latest.slides : fallbackSlides;
      try {
        const updated = unwrapActionResult(
          await updateDeckAction(deckId, {
            slides: slidesToSave,
          })
        );
        setDecks((prev) =>
          prev.map((d) => (d.id === updated.id ? updated : d))
        );
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to save slides."
        );
      }
    }
    timers.set(
      deckId,
      setTimeout(() => {
        saveSlides().catch(() => undefined);
      }, SLIDES_SAVE_DELAY_MS)
    );
  }

  /**
   * Back to a clean deck: default transition, shader and typography for the
   * deck, and every slide drops its own transition, shader, typography and
   * speaker notes.
   * Slide layouts are kept.
   */
  function handleResetAllSlides() {
    style.clear();
    handleTypographyChange(DEFAULT_DECK_TYPOGRAPHY);
    handleTransitionChange(DEFAULT_SLIDE_TRANSITION);
    handleShaderChange(DEFAULT_SLIDE_SHADER);
    const nextSlides = slides.map((slide) => ({
      ...slide,
      shader: undefined,
      shaderSettings: undefined,
      speakerNotes: "",
      transition: undefined,
      typography: undefined,
    }));
    setSlides(nextSlides);
    scheduleSlidesSave(nextSlides);
  }

  /** Adds a slide for each markdown section that no slide shows yet. */
  function handleAddUnplacedSections() {
    const next = appendUnplacedSectionSlides(
      slides,
      mdxSections,
      availableWidgetNames
    );
    if (next.length === slides.length) {
      return;
    }
    style.guard(
      () => {
        setSlides(next);
        setActiveSlideIndex(slides.length);
      },
      { slideDraftOnly: true }
    );
  }

  function handleUploadWidgetToLibrary() {
    widgetFileInputRef.current?.click();
  }

  function handlePresent() {
    if (!activeDeckId) {
      return;
    }
    style.guard((committedSlides) => {
      presentDeck(committedSlides).catch(() => undefined);
    });
  }

  /** Saves the deck, with the slides as just committed, and opens it to present. */
  async function presentDeck(committedSlides: SlideLayout[]) {
    if (!activeDeckId) {
      return;
    }
    setPresenting(true);
    try {
      await handleSave({ slides: committedSlides });
      router.push(`/present/${activeDeckId}/1`);
    } finally {
      setPresenting(false);
    }
  }

  async function handleWidgetFileChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    e.target.value = "";
    setWidgetUploading(true);

    const doUpload = async () => {
      // Auto-save the deck first if it hasn't been persisted yet
      let deckId = activeDeckId;
      if (!deckId) {
        const deck = unwrapActionResult(
          await createDeckAction({
            title,
            mdx,
            slides,
            typography,
            transition,
            shader,
            shaderSettings,
          })
        );
        setDecks((prev) => [...prev, deck]);
        setActiveDeckId(deck.id);
        setDeckWidgets(deck.widgets);
        deckId = deck.id;
      }

      const sourceTsx = await file.text();
      const widget = await uploadDeckWidgetAction({
        deckId,
        fileName: file.name,
        sourceTsx,
      });
      setDeckWidgets((prev) => {
        const next = prev.filter((entry) => entry.id !== widget.id);
        next.push(widget);
        return next;
      });
      // A widget the markdown already uses gets its own box on those slides.
      setSlides((prev) =>
        placeWidgetOnSlides(prev, mdxSections, widget.componentName)
      );
      return widget.componentName;
    };

    const promise = doUpload();

    toast.promise(promise, {
      loading: `Uploading ${file.name}…`,
      success: (componentName) => `"${componentName}" uploaded successfully`,
      error: (err: unknown) =>
        err instanceof Error && err.message
          ? err.message
          : "React widget upload failed. Use a pure React TSX component.",
    });

    try {
      await promise;
    } catch {
      // handled by toast
    } finally {
      setWidgetUploading(false);
    }
  }

  // ── Slide management ──────────────────────────────────────────────────

  function handleAddSlide() {
    style.guard(
      () => {
        const next = [...slides, newSlide()];
        setSlides(next);
        setActiveSlideIndex(next.length - 1);
      },
      { slideDraftOnly: true }
    );
  }

  function handleDeleteSlide(index: number) {
    if (slides.length <= 1) {
      return;
    }
    function removeSlide() {
      const next = slides.filter((_, i) => i !== index);
      setSlides(next);
      setActiveSlideIndex(Math.min(activeSlideIndex, next.length - 1));
      // Don't let Fonts quietly move on to editing a different slide.
      setTypographyScope("deck");
      setTypographyPreview(null);
    }
    // Changes tried on the slide being deleted go with it.
    const draftTarget = style.draft?.target;
    if (
      draftTarget?.kind === "slide" &&
      draftTarget.slideId === slides[index]?.id
    ) {
      style.clear();
      removeSlide();
      return;
    }
    style.guard(removeSlide, { slideDraftOnly: true });
  }

  // Clicking a slide makes Fonts edit just that slide; clicking it again
  // goes back to editing the whole deck.
  function handleSelectSlide(index: number) {
    const isSameSlide =
      index === activeSlideIndex && typographyScope === "slide";
    style.guard(() => {
      setActiveSlideIndex(index);
      setTypographyScope(isSameSlide ? "deck" : "slide");
      setTypographyPreview(null);
    });
  }

  function handleEditDeckTypography() {
    style.guard(
      () => {
        setTypographyScope("deck");
        setTypographyPreview(null);
      },
      { slideDraftOnly: true }
    );
  }

  function handleAddElement(element: Omit<CanvasBox, "id">) {
    const box: CanvasBox = {
      ...element,
      id: `${element.kind ?? "box"}-${nanoid()}`,
    };

    if (slides.length === 0) {
      setSlides([{ canvasLayout: [box], id: nanoid(), speakerNotes: "" }]);
      setActiveSlideIndex(0);
      return;
    }

    setSlides((prev) =>
      prev.map((slide, index) =>
        index === activeSlideIndex
          ? { ...slide, canvasLayout: [...slide.canvasLayout, box] }
          : slide
      )
    );
  }

  function handleSlideLayoutChange(canvasLayout: CanvasBox[]) {
    setSlides((prev) =>
      prev.map((s, i) => (i === activeSlideIndex ? { ...s, canvasLayout } : s))
    );
  }

  function handleSpeakerNotesChangeForSlide(index: number, value: string) {
    setSlides((prev) =>
      prev.map((slide, i) =>
        i === index ? { ...slide, speakerNotes: value } : slide
      )
    );
  }

  const appendSpeakerNotesForSlide = useCallback(
    (index: number, transcript: string) => {
      const cleanedTranscript = transcript.replace(/\s+/g, " ").trim();
      if (!cleanedTranscript) {
        return;
      }
      setSlides((prev) =>
        prev.map((slide, i) => {
          if (i !== index) {
            return slide;
          }
          const currentNotes = slide.speakerNotes ?? "";
          const spacer =
            currentNotes.length === 0 ||
            TRAILING_WHITESPACE_RE.test(currentNotes)
              ? ""
              : " ";
          const nextNotes =
            `${currentNotes}${spacer}${cleanedTranscript}`.slice(
              0,
              NOTES_MAX_LENGTH
            );
          return { ...slide, speakerNotes: nextNotes };
        })
      );
    },
    []
  );

  const stopNotesDictation = useCallback(() => {
    notesRecognitionRef.current?.stop();
    notesRecognitionRef.current = null;
    setDictatingNotes(false);
  }, []);

  const startNotesDictation = useCallback(() => {
    const SpeechRecognitionCtor = getSpeechRecognitionCtor();
    if (!SpeechRecognitionCtor) {
      setNotesSpeechError(
        "Speech recognition is not supported in this browser. Use Chrome or Edge."
      );
      return;
    }
    setNotesSpeechError(null);

    const recognition = new SpeechRecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = navigator.language || "en-US";

    // Dictation keeps writing to the slide it started on; switching slides
    // stops it (see the effect below).
    const targetSlideIndex = activeSlideIndex;

    recognition.onresult = (event) => {
      let transcriptChunk = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (!result?.isFinal) {
          continue;
        }
        const transcript = result[0]?.transcript?.trim();
        if (transcript) {
          transcriptChunk = `${transcriptChunk} ${transcript}`;
        }
      }
      if (transcriptChunk.trim().length > 0) {
        appendSpeakerNotesForSlide(targetSlideIndex, transcriptChunk);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === "not-allowed") {
        setNotesSpeechError(
          "Microphone access was denied. Enable mic permissions and try again."
        );
      } else if (event.error === "audio-capture") {
        setNotesSpeechError("No microphone was detected.");
      } else {
        setNotesSpeechError("Speech recognition failed. Try again.");
      }
    };

    recognition.onend = () => {
      notesRecognitionRef.current = null;
      setDictatingNotes(false);
    };

    notesRecognitionRef.current = recognition;
    try {
      recognition.start();
      setDictatingNotes(true);
    } catch {
      notesRecognitionRef.current = null;
      setDictatingNotes(false);
      setNotesSpeechError("Unable to start speech recognition.");
    }
  }, [appendSpeakerNotesForSlide, activeSlideIndex]);

  const toggleNotesDictation = useCallback(() => {
    if (dictatingNotes) {
      stopNotesDictation();
      return;
    }
    startNotesDictation();
  }, [dictatingNotes, startNotesDictation, stopNotesDictation]);

  // The notes dialog edits the selected slide. Opening or closing it, or
  // selecting another slide, starts fresh: dictation off and no leftover
  // error, so the mic never listens with nothing showing.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the dialog opens or closes, or the selected slide changes.
  useEffect(() => {
    stopNotesDictation();
    setNotesSpeechError(null);
  }, [activeSlideIndex, notesDialogOpen, stopNotesDictation]);

  const activeSlide = slides[activeSlideIndex];

  // Typography scope: in Layout the panel can edit the selected slide on top
  // of the deck; elsewhere it always edits the deck.
  const slideTypographyLabel =
    viewMode === "layout" && activeSlide
      ? `Slide ${activeSlideIndex + 1}`
      : undefined;
  const effectiveTypographyScope: TypographyScope = slideTypographyLabel
    ? typographyScope
    : "deck";
  const isSlideTypographyScope = effectiveTypographyScope === "slide";

  // Fonts and transitions being tried show everywhere straight away, but
  // only Save writes them: the deck's, or one slide's on top of the deck.
  const style = useStyleDraft({
    activeDeckId,
    latestSlidesRef,
    onDraftChange: () => setTypographyPreview(null),
    setDecks,
    setShader,
    setShaderSettings,
    setSlides,
    setTransition,
    setTypography,
    shader,
    shaderSettings,
    slideSaveTimersRef,
    slides,
    target:
      isSlideTypographyScope && activeSlide
        ? { kind: "slide", slideId: activeSlide.id }
        : { kind: "deck" },
    transition,
    typography,
  });
  const {
    displayShader,
    displayShaderSettings,
    displaySlides,
    displayTransition,
    displayTypography,
  } = style;
  const displayActiveSlide = displaySlides[activeSlideIndex];

  // Ctrl/Cmd+S saves the deck and any fonts or transition being tried. The
  // listener stays put; the ref always holds this render's handler.
  const saveShortcutRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    saveShortcutRef.current = () => {
      if (!style.dirty) {
        handleSave();
        return;
      }
      style
        .commit()
        .then((committedSlides) => handleSave({ slides: committedSlides }))
        .catch(() => undefined);
    };
  });
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        saveShortcutRef.current();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Leaving the page with fonts or a transition tried but not saved asks first.
  useEffect(() => {
    if (!style.dirty) {
      return;
    }
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [style.dirty]);

  const slideTypographyOverride = displayActiveSlide?.typography;
  const deckTypographyPreview =
    effectiveTypographyScope === "deck" ? typographyPreview : null;
  const slideTypographyPreview =
    effectiveTypographyScope === "slide" ? typographyPreview : null;
  // The Preview tab shows sections, not slides, so it uses the deck's.
  const previewTypography = useMemo(
    () => ({ ...displayTypography, ...deckTypographyPreview }),
    [displayTypography, deckTypographyPreview]
  );
  const canvasTypography = useMemo(
    () => ({
      ...displayTypography,
      ...deckTypographyPreview,
      ...slideTypographyOverride,
      ...slideTypographyPreview,
    }),
    [
      displayTypography,
      deckTypographyPreview,
      slideTypographyOverride,
      slideTypographyPreview,
    ]
  );
  const typesetControls: TypesetPanelControls = {
    canResetAll:
      !isDefaultDeckTypography(displayTypography) ||
      displaySlides.some((slide) => slide.typography),
    draft: style.controls,
    onPreview: setTypographyPreview,
    onResetAll: () => {
      setTypographyScope("deck");
      style.edit(
        (current) => ({
          ...current,
          clearSlideTypography: slides.some((slide) => slide.typography),
          typography: DEFAULT_DECK_TYPOGRAPHY,
        }),
        DECK_STYLE_TARGET
      );
    },
    onSettingsChange: (changes) =>
      style.edit((current) => ({
        ...current,
        typography: isSlideTypographyScope
          ? normalizeTypographyOverride({ ...current.typography, ...changes })
          : { ...displayTypography, ...current.typography, ...changes },
      })),
    typography: isSlideTypographyScope
      ? resolveSlideTypography(displayTypography, slideTypographyOverride)
      : displayTypography,
  };
  // Transitions share the Fonts scope: a selected slide in Layout edits how
  // that slide enters; otherwise the panel edits the whole deck.
  const slideTransitionOverride = isSlideTypographyScope
    ? displayActiveSlide?.transition
    : undefined;
  const mdxSections = useMemo(() => parseMarkdownSections(mdx), [mdx]);
  const unplacedSectionCount = useMemo(
    () => findUnplacedSectionIds(slides, mdxSections).length,
    [slides, mdxSections]
  );
  // Layout arranges markdown sections; with none and no slides there is
  // nothing to open it for.
  const layoutLocked = mdxSections.length === 0 && slides.length === 0;
  // Creating or opening an empty deck while in Layout goes back to Write,
  // where the content comes from.
  useEffect(() => {
    if (viewMode === "layout" && layoutLocked) {
      setViewMode("editor");
    }
  }, [viewMode, layoutLocked]);

  // What the old top bar held, now in the sidebar.
  const deckActions: DeckActionsControls = {
    creatingDeck,
    // Each resolves once the deck exists, so its button can show a spinner.
    onNewDeck: () => style.guard(() => handleNewDeck()),
    onNewDeckFromTemplate: (templateId) =>
      style.guard(() => handleNewDeck(templateId)),
    layoutLocked,
    onPresent: handlePresent,
    onViewModeChange: (next) => {
      if (next === viewMode) {
        return;
      }
      if (next === "layout") {
        if (layoutLocked) {
          return;
        }
        handleSwitchToLayout().then(() => undefined);
        return;
      }
      // Write edits the deck's fonts only, so a slide's draft is settled first.
      style.guard(() => setViewMode("editor"), { slideDraftOnly: true });
    },
    presenting,
    viewMode,
  };
  const transitionControls: TransitionsPanelControls = {
    canResetAll:
      displayTransition !== DEFAULT_SLIDE_TRANSITION ||
      displaySlides.some((slide) => slide.transition),
    draft: style.controls,
    onResetAll: () => {
      setTypographyScope("deck");
      style.edit(
        (current) => ({
          ...current,
          clearSlideTransitions: slides.some((slide) => slide.transition),
          transition: DEFAULT_SLIDE_TRANSITION,
        }),
        DECK_STYLE_TARGET
      );
    },
    onChange: (next) => {
      if (isSlideTypographyScope) {
        style.edit((current) => ({
          ...current,
          transition: next ?? undefined,
        }));
      } else if (next) {
        style.edit((current) => ({ ...current, transition: next }));
      }
    },
    scope: effectiveTypographyScope,
    slideLabel: slideTypographyLabel,
    value: slideTransitionOverride ?? displayTransition,
  };
  // Shaders share the Fonts scope too: a selected slide in Layout picks its
  // own background; otherwise the panel sets the whole deck's.
  const shaderControls = buildShaderControls({
    displayShader,
    displayShaderSettings,
    displaySlides,
    onScopeToDeck: () => setTypographyScope("deck"),
    savedSlides: slides,
    slideLabel: isSlideTypographyScope ? slideTypographyLabel : undefined,
    slideOverride: isSlideTypographyScope
      ? displayActiveSlide?.shader
      : undefined,
    slideSettings: displayActiveSlide?.shaderSettings,
    style,
  });
  // The sidebar's Notes row opens the notes dialog for the selected slide.
  const notesRow = activeSlide
    ? {
        onToggle: () => setNotesDialogOpen((open) => !open),
        open: notesDialogOpen,
      }
    : undefined;
  const availableWidgetNames = useMemo(
    () => [...new Set(deckWidgets.map((widget) => widget.componentName))],
    [deckWidgets]
  );
  // The sidebar's Widgets row: add an uploaded widget to the selected slide
  // as a box of its own, or upload another one.
  const missingWidgetNames = useMemo(
    () =>
      findMissingWidgetNames(mdx, [
        ...availableWidgetNames,
        ...builtinMdxComponentNames,
      ]),
    [availableWidgetNames, mdx]
  );
  const widgetsControls: WidgetsPanelControls = {
    onAdd: (componentName) =>
      handleAddElement({
        kind: "component",
        componentName,
        x: 30,
        y: 25,
        ...WIDGET_BOX_SIZE,
      }),
    missingNames: missingWidgetNames,
    onUpload: handleUploadWidgetToLibrary,
    openOnMount: openWidgetsPanelOnLayout,
    uploading: widgetUploading,
    widgetNames: availableWidgetNames,
  };

  // A deck with no slides yet opens Layout with one slide per markdown section,
  // so there is something to arrange straight away. Decks that already have
  // slides keep them as they are; new sections can be added from the Slides
  // column instead, so slides the user deleted do not come back on their own.
  async function handleSwitchToLayout(): Promise<SlideLayout[]> {
    setOpenWidgetsPanelOnLayout(false);
    // Fonts tried for the deck in Write stay the deck's in Layout too.
    if (style.draft) {
      setTypographyScope("deck");
    }
    if (slides.length === 0 && mdxSections.length > 0) {
      const generated = generateSlidesFromSections(
        mdxSections,
        availableWidgetNames
      );
      setSlides(generated);
      setActiveSlideIndex(0);
      await handleSave({ slides: generated });
      setViewMode("layout");
      return generated;
    }
    await handleSave();
    setViewMode("layout");
    return slides;
  }

  /**
   * From a missing widget in the Preview tab: open Layout on the slide that
   * shows that section (adding one if no slide does) with the Widgets panel
   * open, where the widget can be uploaded.
   */
  async function handleResolveMissingWidget(section: MarkdownSection) {
    let layoutSlides = await handleSwitchToLayout();
    let index = findSlideIndexForSection(layoutSlides, section.id);
    if (index < 0) {
      layoutSlides = appendUnplacedSectionSlides(
        layoutSlides,
        mdxSections,
        availableWidgetNames
      );
      setSlides(layoutSlides);
      index = findSlideIndexForSection(layoutSlides, section.id);
    }
    if (index >= 0) {
      setActiveSlideIndex(index);
    }
    setOpenWidgetsPanelOnLayout(true);
  }
  return (
    <div className="flex h-svh flex-col overflow-hidden">
      {/* The only thing left up top: the theme, in the corner of the 36px
          header row every editor column has. */}
      <div className="fixed top-1 right-2 z-40">
        <ThemeToggle size="icon-sm" />
      </div>

      {/* One sidebar for both views, so toggling Write / Layout keeps its
          scroll, open panel and signed-in user instead of rebuilding it. */}
      <div className="flex min-h-0 flex-1">
        <DeckSidebar
          actions={deckActions}
          activeDeckId={activeDeckId}
          decks={decks}
          notes={notesRow}
          onAddElement={handleAddElement}
          onDeleteAllDecks={handleDeleteAllDecks}
          onDeleteDeck={handleDeleteDeck}
          onRenameDeck={handleRenameDeck}
          onSelectDeck={handleSelectDeck}
          shaderControls={shaderControls}
          showElementActions={viewMode === "layout"}
          transitionControls={transitionControls}
          typesetControls={typesetControls}
          widgets={widgetsControls}
        />
        {viewMode === "editor" ? (
          <WriteEditorPane
            deckWidgets={deckWidgets}
            editorSubView={editorSubView}
            MdxEditorComponent={MdxEditor as ComponentType<MdxEditorLikeProps>}
            mdx={mdx}
            mdxSections={mdxSections}
            onMdxChange={setMdx}
            onResolveMissingWidget={handleResolveMissingWidget}
            onSetEditorSubView={setEditorSubView}
            previewTypography={previewTypography}
          />
        ) : (
          <WriteLayoutPane
            actions={deckActions}
            activeDeckId={activeDeckId}
            activeSlide={displayActiveSlide}
            activeSlideIndex={activeSlideIndex}
            canResetAllSlides={
              displayTransition !== DEFAULT_SLIDE_TRANSITION ||
              displayShader !== DEFAULT_SLIDE_SHADER ||
              !isDefaultDeckTypography(displayTypography) ||
              displaySlides.some(
                (slide) =>
                  slide.transition ||
                  slide.shader ||
                  slide.typography ||
                  slide.speakerNotes?.trim()
              )
            }
            canvasShader={resolveSlideBackground(
              displayActiveSlide,
              displayShader,
              displayShaderSettings
            )}
            canvasTypography={canvasTypography}
            deckWidgets={deckWidgets}
            mdx={mdx}
            onAddSlide={handleAddSlide}
            onAddUnplacedSections={handleAddUnplacedSections}
            onDeleteSlide={handleDeleteSlide}
            onEditDeckTypography={handleEditDeckTypography}
            onLayoutChange={handleSlideLayoutChange}
            onResetAllSlides={handleResetAllSlides}
            onSelectSlide={handleSelectSlide}
            slides={displaySlides}
            typographyScope={effectiveTypographyScope}
            unplacedSectionCount={unplacedSectionCount}
          />
        )}
      </div>

      {/* Hidden file input for the Widgets panel's upload */}
      <input
        accept=".tsx,.ts"
        className="hidden"
        onChange={handleWidgetFileChange}
        ref={widgetFileInputRef}
        type="file"
      />

      <WriteSpeakerNotesDialog
        dictatingNotes={dictatingNotes}
        notesDialogOpen={notesDialogOpen && Boolean(activeSlide)}
        notesMaxLength={NOTES_MAX_LENGTH}
        notesSpeechError={notesSpeechError}
        onClearNotes={() =>
          handleSpeakerNotesChangeForSlide(activeSlideIndex, "")
        }
        onClose={() => setNotesDialogOpen(false)}
        onNotesChange={(value) =>
          handleSpeakerNotesChangeForSlide(activeSlideIndex, value)
        }
        onNotesDialogOpenChange={setNotesDialogOpen}
        onToggleDictation={toggleNotesDictation}
        slide={activeSlide}
        slideIndexLabel={activeSlideIndex}
        speechSupported={speechSupported}
      />
    </div>
  );
}
