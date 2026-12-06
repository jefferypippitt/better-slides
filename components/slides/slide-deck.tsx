"use client";

import { usePathname } from "next/navigation";
import { useTransitionRouter } from "next-view-transitions";
import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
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
  syncEndpoint?: string;
}

/** Where a navigation came from: only the view that made a move sends it. */
interface NavigateOptions {
  /** Moved because another view did; do not send it back to the server. */
  fromRemote?: boolean;
}

const SLIDE_INDEX_RE = /\/(\d+)$/;
const INTERACTIVE_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);
/** How often the notes window is told the slide, so it keeps showing "Live". */
const HEARTBEAT_MS = 2000;

export function SlideDeck({
  children,
  basePath = "/slides",
  slides,
  syncEndpoint,
}: SlideDeckProps) {
  const router = useTransitionRouter();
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
  const total = slides.length;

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

  /** Tells notes windows in this browser which slide the deck is on. */
  const broadcastState = useCallback(
    (page: number) => {
      const channelName = getChannelName();
      if (!channelName) {
        return;
      }
      const channel = new BroadcastChannel(channelName);
      channel.postMessage({ kind: "state", slide: page, total });
      channel.close();
    },
    [getChannelName, total]
  );

  const navigateToPage = useCallback(
    async (targetPage: number, options: NavigateOptions = {}) => {
      const boundedPage = Math.max(1, Math.min(targetPage, total));
      if (isNavigatingRef.current) {
        // Mid-transition: remember only the latest target and go there next.
        pendingTargetRef.current =
          boundedPage === projectedPageRef.current
            ? null
            : { page: boundedPage, options };
        return;
      }

      const fromPage = projectedPageRef.current;
      if (boundedPage === fromPage) {
        return;
      }

      isNavigatingRef.current = true;
      projectedPageRef.current = boundedPage;
      // Tell other views straight away, not after the transition.
      broadcastState(boundedPage);
      if (!options.fromRemote) {
        syncClientRef.current?.publish(boundedPage, total);
      }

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
        if (queued && queued.page !== projectedPageRef.current) {
          navigateToPage(queued.page, queued.options).catch(() => {
            // ignore queued navigation errors
          });
        }
      }
    },
    [basePath, broadcastState, router, total]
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
        navigateRef.current(state.slide, { fromRemote: true }).catch(() => {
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
    broadcastState(page);
    syncClientRef.current?.publish(page, total);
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
      broadcastState(projectedPageRef.current);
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
        | { kind?: "control"; slide?: number; total?: number }
        | { kind?: "request-state" }
        | undefined;

      if (!message) {
        return;
      }

      if (message.kind === "request-state") {
        channel.postMessage({
          kind: "state",
          slide: projectedPageRef.current,
          total,
        });
        return;
      }

      if (message.kind !== "control" || typeof message.slide !== "number") {
        return;
      }

      navigateRef.current(message.slide).catch(() => {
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

      const normalizedKey = normalizeNavigationKey(e.key);
      if (normalizedKey === navigationKeybinds.nextKey) {
        e.preventDefault();
        navigateRef.current(projectedPageRef.current + 1).catch(() => {
          // ignore keyboard navigation errors
        });
      } else if (normalizedKey === navigationKeybinds.prevKey) {
        e.preventDefault();
        navigateRef.current(projectedPageRef.current - 1).catch(() => {
          // ignore keyboard navigation errors
        });
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [navigationKeybinds]);

  return <>{children}</>;
}
