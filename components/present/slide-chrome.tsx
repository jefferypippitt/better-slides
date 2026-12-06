"use client";

import { X } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { END_PRESENTATION_EVENT } from "@/lib/presenter-sync-client";

interface SlideChromeProps {
  deckId: string;
  syncEndpoint?: string;
  total: number;
}

function getChannelName(syncEndpoint: string): string | null {
  try {
    const url = new URL(syncEndpoint, window.location.origin);
    const deckId = url.searchParams.get("deckId");
    return deckId ? `better-slides-notes-${deckId}` : null;
  } catch {
    return null;
  }
}

export function SlideChrome({ deckId, total, syncEndpoint }: SlideChromeProps) {
  const router = useRouter();

  const handleEnd = useCallback(() => {
    if (syncEndpoint) {
      // The deck sends "ended" in order after its own pending slide change;
      // only if no deck handled it is it sent from here.
      const handledByDeck = !window.dispatchEvent(
        new Event(END_PRESENTATION_EVENT, { cancelable: true })
      );
      if (!handledByDeck) {
        fetch(syncEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slide: 0, total }),
        }).catch(() => undefined);
      }

      const endChannelName = getChannelName(syncEndpoint);
      if (endChannelName) {
        const channel = new BroadcastChannel(endChannelName);
        channel.postMessage({ kind: "ended" });
        channel.close();
      }
    }
    const q = new URLSearchParams({ deck: deckId });
    router.push(`/write?${q.toString()}`);
  }, [deckId, router, syncEndpoint, total]);

  return (
    <>
      {/* Slide frame. Its own view-transition name keeps it drawn, still,
          above the slides while they animate (see globals.css). */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-4 z-50 rounded-2xl border border-foreground/15 shadow-[0_0_0_1px_hsl(var(--background))_inset] [view-transition-name:present-frame]"
      />

      {/* Close button */}
      <div className="fixed top-6 right-6 z-60 [view-transition-name:present-close]">
        <button
          aria-label="Exit presentation"
          className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          onClick={handleEnd}
          type="button"
        >
          <X size={16} weight="bold" />
        </button>
      </div>
    </>
  );
}
