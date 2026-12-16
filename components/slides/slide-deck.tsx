"use client";

import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ClickStepProvider } from "@/components/present/click-step";
import { advanceClickPosition, stepCountsForSlides } from "@/lib/click-steps";
import {
  DEFAULT_NAVIGATION_KEYBINDS,
  loadNavigationKeybinds,
  NAVIGATION_KEYBINDS_STORAGE_KEY,
  normalizeNavigationKey,
} from "@/lib/navigation-keybinds";
import {
  END_PRESENTATION_EVENT,
  PresenterSyncClient,
  type RemoteSlideState,
} from "@/lib/presenter-sync-client";
import { navigateSlideWithTransition } from "@/lib/slide-transition";

interface SlideDeckProps {
  basePath?: string;
  children: ReactNode;
  className?: string;
  showCounter?: boolean;
  showProgress?: boolean;
  slides: ReactNode[];
  speakerNotes?: (string | ReactNode | null)[];
  /** Beats on each slide, in slide order. A missing slide counts as one beat. */
  stepsPerSlide?: readonly number[];
  syncEndpoint?: string;
}

/** Where a navigation came from: only the view that made a move sends it. */
interface NavigateOptions {
  /** Moved because another view did; do not send it back to the server. */
  fromRemote?: boolean;
  /** Beat to show on the target slide. Omitted means the first beat. */
  step?: number;
}

function directionForKey(
  key: string,
  nextKey: string,
  prevKey: string
): "next" | "prev" | null {
  if (key === nextKey) {
    return "next";
  }
  if (key === prevKey) {
    return "prev";
  }
  return null;
}

const SLIDE_INDEX_RE = /\/(\d+)$/;
const INTERACTIVE_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);
/** How often the notes window is told the slide, so it keeps showing "Live". */
const HEARTBEAT_MS = 2000;

export function SlideDeck({
  children,
  basePath = "/slides",
  slides,
  stepsPerSlide = [],
  syncEndpoint,
}: SlideDeckProps) {
  const router = useRouter();
  const pathname = usePathname();
  /**
   * The slide the deck is on or moving to. This, not the URL, is what other
   * views are told: mid-transition the URL still shows the previous slide.
   */
  const projectedPageRef = useRef(1);
  const isNavigatingRef = useRef(false);
  const pendingTargetRef = useRef<{
    options: NavigateOptions;
    page: number;
  } | null>(null);
  const syncClientRef = useRef<PresenterSyncClient | null>(null);
  const announcedRef = useRef(false);
  /** Slides this deck navigated to whose URL may still be on its way. */
  const pushedPagesRef = useRef(new Set<number>());
  const [navigationKeybinds, setNavigationKeybinds] = useState(
    DEFAULT_NAVIGATION_KEYBINDS
  );
  /** Beat revealed on each slide. Missing means the first beat. */
  const [stepBySlide, setStepBySlide] = useState<
    Readonly<Record<number, number>>
  >({});
  const stepBySlideRef = useRef(stepBySlide);
  const stepsPerSlideRef = useRef(stepsPerSlide);
  const total = slides.length;
  const totalRef = useRef(total);
  stepsPerSlideRef.current = stepsPerSlide;
  totalRef.current = total;

  const stepFor = useCallback(
    (page: number) => stepBySlideRef.current[page] ?? 0,
    []
  );

  const rememberStep = useCallback((page: number, step: number) => {
    if (stepBySlideRef.current[page] === step) {
      return;
    }
    const next = { ...stepBySlideRef.current, [page]: step };
    stepBySlideRef.current = next;
    setStepBySlide(next);
  }, []);

  const getChannelName = useCallback(() => {
    if (!syncEndpoint) {
      return null;
    }
    try {
      const url = new URL(syncEndpoint, window.location.origin);
      const deckId = url.searchParams.get("deckId");
      return deckId ? `better-slides-notes-${deckId}` : null;
    } catch {
      return null;
    }
  }, [syncEndpoint]);

  const getUrlPage = useCallback(() => {
    const match = pathname.match(SLIDE_INDEX_RE);
    return match ? Number(match[1]) : 1;
  }, [pathname]);

  useEffect(() => {
    setNavigationKeybinds(loadNavigationKeybinds());

    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === NAVIGATION_KEYBINDS_STORAGE_KEY) {
        setNavigationKeybinds(loadNavigationKeybinds());
      }
    };

    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  /** Tells notes windows in this browser which slide and beat the deck is on. */
  const broadcastState = useCallback(
    (page: number, step: number) => {
      const channelName = getChannelName();
      if (!channelName) {
        return;
      }
      const channel = new BroadcastChannel(channelName);
      channel.postMessage({ kind: "state", slide: page, step, total });
      channel.close();
    },
    [getChannelName, total]
  );

  const holdIfNavigating = useCallback(
    (page: number, step: number, options: NavigateOptions) => {
      if (!isNavigatingRef.current) {
        return false;
      }
      // Mid-transition: remember only the latest target and go there next.
      const sameTarget =
        page === projectedPageRef.current && step === stepFor(page);
      pendingTargetRef.current = sameTarget
        ? null
        : { page, options: { ...options, step } };
      return true;
    },
    [stepFor]
  );

  const navigateToPage = useCallback(
    async (targetPage: number, options: NavigateOptions = {}) => {
      const boundedPage = Math.max(1, Math.min(targetPage, total));
      const targetStep = options.step ?? 0;
      if (holdIfNavigating(boundedPage, targetStep, options)) {
        return;
      }

      const fromPage = projectedPageRef.current;
      const samePage = boundedPage === fromPage;
      if (samePage && targetStep === stepFor(boundedPage)) {
        return;
      }

      // Record the beat before moving so the incoming slide opens on it,
      // and the slide still on screen keeps the beat it already had.
      rememberStep(boundedPage, targetStep);
      broadcastState(boundedPage, targetStep);
      if (!options.fromRemote) {
        syncClientRef.current?.publish(boundedPage, total, targetStep);
      }
      if (samePage) {
        return;
      }

      isNavigatingRef.current = true;
      projectedPageRef.current = boundedPage;

      pushedPagesRef.current.add(boundedPage);
      try {
        await navigateSlideWithTransition({
          direction: boundedPage > fromPage ? "forward" : "backward",
          href: `${basePath}/${boundedPage}`,
          router,
        });
      } finally {
        isNavigatingRef.current = false;
        const queued = pendingTargetRef.current;
        pendingTargetRef.current = null;
        if (
          queued &&
          (queued.page !== projectedPageRef.current ||
            (queued.options.step ?? 0) !== stepFor(queued.page))
        ) {
          navigateToPage(queued.page, queued.options).catch(() => {
            // ignore queued navigation errors
          });
        }
      }
    },
    [
      basePath,
      broadcastState,
      holdIfNavigating,
      rememberStep,
      router,
      stepFor,
      total,
    ]
  );

  // Remote updates arrive through long-lived listeners; they call the latest
  // navigateToPage through this ref so the listeners are not recreated.
  const navigateRef = useRef(navigateToPage);
  useEffect(() => {
    navigateRef.current = navigateToPage;
  }, [navigateToPage]);

  // Server sync: one client per deck view, so changes go out one at a time
  // and this view's own echoes are ignored.
  useEffect(() => {
    if (!syncEndpoint) {
      return;
    }
    const client = new PresenterSyncClient({
      endpoint: syncEndpoint,
      onRemote: (state: RemoteSlideState) => {
        navigateRef
          .current(state.slide, { fromRemote: true, step: state.step ?? 0 })
          .catch(() => {
            // ignore remote navigation errors
          });
      },
    });
    syncClientRef.current = client;
    return () => {
      syncClientRef.current = null;
    };
  }, [syncEndpoint]);

  // The URL changed without navigateToPage (first load, browser back or
  // forward): take that slide as current and tell the other views.
  useEffect(() => {
    if (isNavigatingRef.current) {
      return;
    }
    const page = getUrlPage();
    const isFirstAnnouncement = !announcedRef.current;
    if (!isFirstAnnouncement) {
      if (page === projectedPageRef.current) {
        // Arrived where this deck was going; older URLs are no longer due.
        pushedPagesRef.current.clear();
        return;
      }
      if (pushedPagesRef.current.has(page)) {
        // A slow URL for a slide this deck already moved past: not a move.
        pushedPagesRef.current.delete(page);
        return;
      }
    }
    announcedRef.current = true;
    projectedPageRef.current = page;
    const step = stepBySlideRef.current[page] ?? 0;
    broadcastState(page, step);
    syncClientRef.current?.publish(page, total, step);
  }, [broadcastState, getUrlPage, total]);

  // Exit: end the presentation through the sync client, so "ended" goes out
  // after any slide change still on its way instead of being overwritten.
  useEffect(() => {
    const onEnd = (event: Event) => {
      const client = syncClientRef.current;
      if (!client) {
        return;
      }
      event.preventDefault();
      client.end(total);
    };
    window.addEventListener(END_PRESENTATION_EVENT, onEnd);
    return () => window.removeEventListener(END_PRESENTATION_EVENT, onEnd);
  }, [total]);

  // Heartbeat: keep notes windows showing "Live" when the deck is idle.
  useEffect(() => {
    if (!syncEndpoint) {
      return;
    }
    const id = setInterval(() => {
      const page = projectedPageRef.current;
      broadcastState(page, stepBySlideRef.current[page] ?? 0);
    }, HEARTBEAT_MS);
    return () => clearInterval(id);
  }, [broadcastState, syncEndpoint]);

  // Broadcast channel — remote control from a notes window in this browser.
  // Those moves are sent on to the server, so phones follow too.
  useEffect(() => {
    const channelName = getChannelName();
    if (!channelName) {
      return;
    }
    const channel = new BroadcastChannel(channelName);
    const onMessage = (event: MessageEvent<unknown>) => {
      const message = event.data as
        | { kind?: "control"; slide?: number; step?: number; total?: number }
        | { kind?: "request-state" }
        | undefined;

      if (!message) {
        return;
      }

      if (message.kind === "request-state") {
        const page = projectedPageRef.current;
        channel.postMessage({
          kind: "state",
          slide: page,
          step: stepBySlideRef.current[page] ?? 0,
          total,
        });
        return;
      }

      if (message.kind !== "control" || typeof message.slide !== "number") {
        return;
      }

      navigateRef
        .current(message.slide, { step: message.step ?? 0 })
        .catch(() => {
          // ignore remote control navigation errors
        });
    };

    channel.addEventListener("message", onMessage);
    return () => {
      channel.removeEventListener("message", onMessage);
      channel.close();
    };
  }, [getChannelName, total]);

  // Server stream — follow moves made on other devices (e.g. a phone).
  useEffect(() => {
    if (!syncEndpoint) {
      return;
    }

    const url = new URL(syncEndpoint, window.location.origin);
    url.pathname = `${url.pathname}/stream`;
    const es = new EventSource(url.toString());
    // The first message is whatever the server had before this deck opened
    // (maybe a previous session); this deck's own slide wins over it.
    let isFirstMessage = true;

    es.onmessage = (event: MessageEvent<string>) => {
      try {
        const data = JSON.parse(event.data) as RemoteSlideState;
        if (isFirstMessage) {
          isFirstMessage = false;
          return;
        }
        if (data.ended || data.slide < 1) {
          return;
        }
        syncClientRef.current?.receive(data);
      } catch {
        // ignore parse errors
      }
    };

    return () => es.close();
  }, [syncEndpoint]);

  // Keyboard navigation
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      const target = e.target as HTMLElement;
      if (
        INTERACTIVE_TAGS.has(target.tagName) ||
        target.isContentEditable ||
        Boolean(target.closest("[data-slide-interactive]"))
      ) {
        return;
      }

      const direction = directionForKey(
        normalizeNavigationKey(e.key),
        navigationKeybinds.nextKey,
        navigationKeybinds.prevKey
      );
      if (!direction) {
        return;
      }
      e.preventDefault();
      const page = projectedPageRef.current;
      const position = advanceClickPosition(
        { slide: page, step: stepBySlideRef.current[page] ?? 0 },
        direction,
        stepCountsForSlides(stepsPerSlideRef.current, totalRef.current)
      );
      if (!position) {
        return;
      }
      navigateRef.current(position.slide, { step: position.step }).catch(() => {
        // ignore keyboard navigation errors
      });
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [navigationKeybinds]);

  return (
    <ClickStepProvider stepBySlide={stepBySlide}>{children}</ClickStepProvider>
  );
}
