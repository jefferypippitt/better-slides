"use client";

import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import type { StyleDraftControls } from "@/components/editor/sidebar/style-draft-bar";
import { unwrapActionResult } from "@/lib/action-result";
import type { ShaderSettings, SlideShaderId } from "@/lib/deck-shaders";
import type { SlideTransitionId } from "@/lib/deck-transitions";
import {
  type DeckTypography,
  resolveSlideTypography,
} from "@/lib/deck-typeset";
import type { Deck, SlideLayout } from "@/lib/decks";
import {
  applyDeckStyleToSlides,
  applyStyleToSlide,
  isSameStyleTarget,
  isStyleDraftDirty,
  type StyleDraft,
  type StyleSnapshot,
  type StyleTarget,
  startStyleDraft,
  updateStyleDraft,
} from "@/lib/style-draft";
import { updateDeckAction } from "@/server/actions/decks";

interface UseStyleDraftOptions {
  activeDeckId: string | null;
  /** The slides a delayed save sends, kept current when a slide is saved. */
  latestSlidesRef: RefObject<{ deckId: string | null; slides: SlideLayout[] }>;
  /** Cleared whenever the draft changes, so a hover preview never sticks. */
  onDraftChange: () => void;
  setDecks: Dispatch<SetStateAction<Deck[]>>;
  setShader: (shader: SlideShaderId) => void;
  setShaderSettings: (settings: ShaderSettings) => void;
  setSlides: (slides: SlideLayout[]) => void;
  setTransition: (transition: SlideTransitionId) => void;
  setTypography: (typography: DeckTypography) => void;
  /** Delayed slide saves; a slide Save sends the latest slides instead. */
  shader: SlideShaderId;
  shaderSettings: ShaderSettings;
  slideSaveTimersRef: RefObject<Map<string, ReturnType<typeof setTimeout>>>;
  slides: SlideLayout[];
  /** What the Fonts, Transitions and Shaders panels edit right now. */
  target: StyleTarget;
  transition: SlideTransitionId;
  typography: DeckTypography;
}

type StyleSwitch = (committedSlides: SlideLayout[]) => void | Promise<void>;

/**
 * Fonts, transitions and shaders being tried for the deck, or for one slide
 * on top of it. They show everywhere straight away; Save writes them, and so
 * does moving to another slide, deck or view, without asking.
 */
export function useStyleDraft({
  activeDeckId,
  latestSlidesRef,
  onDraftChange,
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
  target,
  transition,
  typography,
}: UseStyleDraftOptions) {
  // Kept with the deck it was made in, so opening or deleting a deck drops it.
  const [stored, setStored] = useState<{
    deckId: string | null;
    draft: StyleDraft;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const draft = stored?.deckId === activeDeckId ? stored.draft : null;
  const dirty = draft ? isStyleDraftDirty(draft) : false;
  const snapshot = draft?.current ?? null;
  const deckSnapshot = draft?.target.kind === "deck" ? snapshot : null;
  const slideDraftId =
    draft?.target.kind === "slide" ? draft.target.slideId : null;

  const displayTypography = useMemo(
    () => resolveSlideTypography(typography, deckSnapshot?.typography),
    [typography, deckSnapshot]
  );
  const displayTransition = deckSnapshot?.transition ?? transition;
  const displayShader = deckSnapshot?.shader ?? shader;
  const displayShaderSettings = deckSnapshot?.shaderSettings ?? shaderSettings;
  const displaySlides = useMemo(() => {
    if (!snapshot) {
      return slides;
    }
    return slideDraftId
      ? applyStyleToSlide(slides, slideDraftId, snapshot)
      : applyDeckStyleToSlides(slides, snapshot);
  }, [slides, slideDraftId, snapshot]);

  function setDraft(next: StyleDraft | null) {
    setStored(next ? { deckId: activeDeckId, draft: next } : null);
    onDraftChange();
  }

  function savedStyleFor(styleTarget: StyleTarget): StyleSnapshot {
    if (styleTarget.kind === "deck") {
      return { shader, shaderSettings, transition, typography };
    }
    const slide = slides.find((s) => s.id === styleTarget.slideId);
    return {
      shader: slide?.shader,
      shaderSettings: slide?.shaderSettings,
      transition: slide?.transition,
      typography: slide?.typography,
    };
  }

  /**
   * Changes the draft for what the panels edit now, or for editTarget. A
   * draft for another target is replaced.
   */
  function edit(
    change: (current: StyleSnapshot) => StyleSnapshot,
    editTarget: StyleTarget = target
  ) {
    const base =
      draft && isSameStyleTarget(draft.target, editTarget)
        ? draft
        : startStyleDraft(editTarget, savedStyleFor(editTarget));
    setDraft(updateStyleDraft(base, change(base.current)));
  }

  async function save(
    deckId: string,
    updates: {
      shader?: SlideShaderId;
      shaderSettings?: ShaderSettings;
      slides?: SlideLayout[];
      transition?: SlideTransitionId;
      typography?: DeckTypography;
    }
  ) {
    setSaving(true);
    try {
      const updated = unwrapActionResult(
        await updateDeckAction(deckId, updates)
      );
      setDecks((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save style.");
    } finally {
      setSaving(false);
    }
  }

  /** Sets the slides now, and drops a delayed slide save that'd send older ones. */
  function replaceSlides(nextSlides: SlideLayout[]) {
    setSlides(nextSlides);
    latestSlidesRef.current = { deckId: activeDeckId, slides: nextSlides };
    if (activeDeckId) {
      clearTimeout(slideSaveTimersRef.current.get(activeDeckId));
      slideSaveTimersRef.current.delete(activeDeckId);
    }
  }

  async function commitDeck(next: StyleSnapshot) {
    const nextTypography = resolveSlideTypography(typography, next.typography);
    const nextTransition = next.transition ?? transition;
    const nextShader = next.shader ?? shader;
    const nextShaderSettings = next.shaderSettings ?? shaderSettings;
    const nextSlides = applyDeckStyleToSlides(slides, next);
    const slidesChanged = nextSlides !== slides;
    setTypography(nextTypography);
    setTransition(nextTransition);
    setShader(nextShader);
    setShaderSettings(nextShaderSettings);
    if (slidesChanged) {
      replaceSlides(nextSlides);
    }
    // A deck that was never saved keeps them until its first save.
    if (activeDeckId) {
      await save(activeDeckId, {
        shader: nextShader,
        shaderSettings: nextShaderSettings,
        slides: slidesChanged ? nextSlides : undefined,
        transition: nextTransition,
        typography: nextTypography,
      });
    }
    return nextSlides;
  }

  async function commitSlide(slideId: string, next: StyleSnapshot) {
    const nextSlides = applyStyleToSlide(slides, slideId, next);
    replaceSlides(nextSlides);
    if (activeDeckId) {
      await save(activeDeckId, { slides: nextSlides });
    }
    return nextSlides;
  }

  /**
   * Saves the draft and ends it. Resolves with the slides as they are after
   * it, so a save that follows doesn't send older ones.
   */
  async function commit(): Promise<SlideLayout[]> {
    setDraft(null);
    if (!(draft && dirty)) {
      return slides;
    }
    if (draft.target.kind === "slide") {
      return await commitSlide(draft.target.slideId, draft.current);
    }
    return await commitDeck(draft.current);
  }

  /**
   * Runs an action that moves to another deck, slide or view. Unsaved changes
   * are saved first, so trying a look on one slide and moving on to the next
   * keeps it without asking. slideDraftOnly: the action keeps the deck as the
   * target, so only a slide's draft needs settling. Resolves once the action
   * has finished.
   */
  async function guard(
    run: StyleSwitch,
    options?: { slideDraftOnly?: boolean }
  ): Promise<void> {
    if (!draft || (options?.slideDraftOnly && !slideDraftId)) {
      await run(slides);
      return;
    }
    await run(await commit());
  }

  const controls: StyleDraftControls = {
    dirty,
    onSave: () => {
      commit().catch(() => undefined);
    },
    saving,
  };

  return {
    clear: () => setDraft(null),
    commit,
    controls,
    dirty,
    displayShader,
    displayShaderSettings,
    displaySlides,
    displayTransition,
    displayTypography,
    draft,
    edit,
    guard,
  };
}
