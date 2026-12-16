"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  advanceClickPosition,
  type ClickDirection,
  noteForClickStep,
  stepCountsForSlides,
} from "@/lib/click-steps";
import {
  PendingSlideTarget,
  PresenterSyncClient,
  type RemoteSlideState,
} from "@/lib/presenter-sync-client";

interface UseNotesSyncOptions {
  notes: (string | null)[];
  /** Beats on each slide, so next reveals a beat before changing slides. */
  stepsPerSlide?: readonly number[];
  syncEndpoint: string;
  syncMode?: "poll" | "broadcast";
}

interface NotesSyncData {
  active: boolean;
  atEnd: boolean;
  atStart: boolean;
  connected: boolean;
  currentNote: string | null;
  dotColor: string;
  ended: boolean;
  go: (direction: ClickDirection) => void;
  handleDisconnect: () => void;
  handleReconnect: () => void;
  label: string;
  slideIndex: number;
  statusLabel: string;
  total: number;
  viewers: number;
}

function generateId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function getOrCreateClientId(): string {
  const key = "better-slides-cid";
  const existing = sessionStorage.getItem(key);
  if (existing) {
    return existing;
  }
  const id = generateId();
  sessionStorage.setItem(key, id);
  return id;
}

function buildStreamUrl(syncEndpoint: string, cid: string | null): string {
  const url = new URL(syncEndpoint, window.location.origin);
  url.pathname = `${url.pathname}/stream`;
  if (cid) {
    url.searchParams.set("cid", cid);
  }
  return url.toString();
}

export function useNotesSync({
  notes,
  stepsPerSlide = [],
  syncEndpoint,
  syncMode = "poll",
}: UseNotesSyncOptions): NotesSyncData {
  const [slideIndex, setSlideIndex] = useState(0);
  const [step, setStep] = useState(0);
  const [total, setTotal] = useState(notes.length || 1);
  const [connected, setConnected] = useState(false);
  const [active, setActive] = useState(true);
  const [ended, setEnded] = useState(false);
  const [viewers, setViewers] = useState(0);
  const clientId = useRef<string | null>(null);
  // Poll mode (phone): moves go through the server in order, ignoring this
  // view's own echoes. Broadcast mode (same browser): right after a move,
  // ignore older slides still on their way from the deck.
  const syncClientRef = useRef<PresenterSyncClient | null>(null);
  const pendingTargetRef = useRef(new PendingSlideTarget());

  useEffect(() => {
    if (syncMode !== "poll") {
      return;
    }
    syncClientRef.current = new PresenterSyncClient({
      endpoint: syncEndpoint,
      onRemote: (state) => {
        setSlideIndex(Math.max(0, state.slide - 1));
        setStep(state.step ?? 0);
      },
      role: "remote",
    });
    return () => {
      syncClientRef.current = null;
    };
  }, [syncEndpoint, syncMode]);

  useEffect(() => {
    clientId.current = getOrCreateClientId();
  }, []);

  const extractDeckId = useCallback((): string | null => {
    try {
      const url =
        typeof window === "undefined"
          ? new URL(syncEndpoint, "http://localhost")
          : new URL(syncEndpoint, window.location.origin);
      return url.searchParams.get("deckId");
    } catch {
      return null;
    }
  }, [syncEndpoint]);

  const getChannelName = useCallback((): string | null => {
    const deckId = extractDeckId();
    if (!deckId) {
      return null;
    }
    return `better-slides-notes-${deckId}`;
  }, [extractDeckId]);

  // SSE-based sync for poll mode
  useEffect(() => {
    if (syncMode !== "poll") {
      return;
    }
    if (!active) {
      setConnected(false);
      return;
    }

    const cid = clientId.current;
    const url = buildStreamUrl(syncEndpoint, cid);
    const es = new EventSource(url);

    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.onmessage = (event: MessageEvent<string>) => {
      try {
        const data = JSON.parse(event.data) as RemoteSlideState;
        if (data.ended) {
          setEnded(true);
          setActive(false);
          setConnected(false);
          es.close();
          return;
        }
        setTotal(data.total);
        setConnected(true);
        syncClientRef.current?.receive(data);
        if (typeof data.viewers === "number") {
          setViewers(data.viewers);
        }
      } catch {
        // ignore parse errors
      }
    };

    return () => es.close();
  }, [active, syncEndpoint, syncMode]);

  // BroadcastChannel sync for broadcast mode (same device / window)
  useEffect(() => {
    if (syncMode !== "broadcast") {
      return;
    }
    if (!active) {
      setConnected(false);
      return;
    }
    const channelName = getChannelName();
    if (!channelName) {
      return;
    }
    const channel = new BroadcastChannel(channelName);
    setConnected(false);
    let timeoutId = window.setTimeout(() => {
      setConnected(false);
    }, 2500);

    const onMessage = (event: MessageEvent<unknown>) => {
      const message = event.data as
        | {
            kind?: "state" | "ended";
            slide?: number;
            step?: number;
            total?: number;
          }
        | undefined;
      if (!message) {
        return;
      }
      if (message.kind === "ended") {
        setEnded(true);
        setActive(false);
        setConnected(false);
        window.clearTimeout(timeoutId);
        channel.close();
        return;
      }
      if (message.kind !== "state") {
        return;
      }
      if (typeof message.total === "number") {
        setTotal(message.total);
      }
      if (
        typeof message.slide === "number" &&
        !pendingTargetRef.current.shouldIgnore(message.slide)
      ) {
        setSlideIndex(Math.max(0, message.slide - 1));
        if (typeof message.step === "number") {
          setStep(message.step);
        }
      }
      setConnected(true);
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        setConnected(false);
      }, 2500);
    };

    channel.addEventListener("message", onMessage);
    channel.postMessage({ kind: "request-state" });

    return () => {
      window.clearTimeout(timeoutId);
      channel.removeEventListener("message", onMessage);
      channel.close();
    };
  }, [active, getChannelName, syncMode]);

  const go = useCallback(
    (direction: ClickDirection) => {
      const position = advanceClickPosition(
        { slide: slideIndex + 1, step },
        direction,
        stepCountsForSlides(stepsPerSlide, total)
      );
      if (!position) {
        return;
      }
      setSlideIndex(position.slide - 1);
      setStep(position.step);

      if (!active) {
        return;
      }

      if (syncMode === "broadcast") {
        pendingTargetRef.current.set(position.slide);
        const channelName = getChannelName();
        if (channelName) {
          const channel = new BroadcastChannel(channelName);
          channel.postMessage({
            kind: "control",
            slide: position.slide,
            step: position.step,
            total,
          });
          channel.close();
        }
        return;
      }
      syncClientRef.current?.publish(position.slide, total, position.step);
    },
    [active, getChannelName, slideIndex, step, stepsPerSlide, syncMode, total]
  );

  const handleDisconnect = () => {
    setActive(false);
    setConnected(false);
  };

  const handleReconnect = () => {
    setActive(true);
  };

  const stepsHere = stepCountsForSlides(stepsPerSlide, total)[slideIndex] ?? 1;
  const currentNote = noteForClickStep(
    slideIndex >= 0 && slideIndex < notes.length ? notes[slideIndex] : null,
    step
  );
  const atStart = slideIndex <= 0 && step <= 0;
  const atEnd = slideIndex >= total - 1 && step >= stepsHere - 1;
  const label =
    stepsHere > 1
      ? `Slide ${slideIndex + 1} / ${total} · ${step + 1}/${stepsHere}`
      : `Slide ${slideIndex + 1} / ${total}`;

  let dotColor = "#525252";
  let statusLabel = "Paused";
  if (active) {
    dotColor = connected ? "#22c55e" : "#ef4444";
    statusLabel = connected ? "Live" : "Connecting…";
  }

  return {
    slideIndex,
    total,
    connected,
    active,
    ended,
    viewers,
    atEnd,
    atStart,
    currentNote,
    label,
    dotColor,
    statusLabel,
    go,
    handleDisconnect,
    handleReconnect,
  };
}
