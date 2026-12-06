"use client";

import { CopyIcon, NotebookIcon } from "@phosphor-icons/react";
import Image from "next/image";
import { useMemo, useState } from "react";
import { PanelCard, SidePanel } from "@/components/editor/sidebar/panel-card";

export const PRESENTER_PANEL_ID = "deck-presenter-panel";

const PUBLIC_NOTES_BASE_URL = process.env.NEXT_PUBLIC_NOTES_BASE_URL?.trim();
const TRAILING_SLASH_RE = /\/+$/;
/** How long "Copied" shows after copying the notes link. */
const COPIED_FEEDBACK_MS = 1800;
const QR_SIZE_PX = 160;

/**
 * Tools for presenting a saved deck, opened from the Presenter row: a
 * speaker-notes window, and a QR code to follow the notes on a phone.
 */
export function PresenterPanel({ deckId }: { deckId: string }) {
  const [copied, setCopied] = useState(false);
  const notesPath = `/notes/${deckId}?mode=window`;

  // The phone scans this, so it needs the full address, not just the path.
  const notesUrl = useMemo(() => {
    const origin = typeof window === "undefined" ? "" : window.location.origin;
    const baseUrl = PUBLIC_NOTES_BASE_URL || origin;
    return baseUrl
      ? `${baseUrl.replace(TRAILING_SLASH_RE, "")}${notesPath}`
      : notesPath;
  }, [notesPath]);

  async function copyNotesLink() {
    try {
      await navigator.clipboard.writeText(notesUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    } catch {
      setCopied(false);
    }
  }

  return (
    <SidePanel id={PRESENTER_PANEL_ID} label="Presenter">
      <PanelCard
        category="Speaker notes"
        href={notesPath}
        icon={NotebookIcon}
        label="Open notes window"
      />
      <div className="flex flex-col gap-2 rounded-md border p-2">
        <span>
          <span className="block text-[10px] text-muted-foreground">
            Notes on your phone
          </span>
          <span className="block font-medium text-xs">Scan to follow</span>
        </span>
        <div className="flex justify-center rounded bg-white p-2">
          <Image
            alt="QR code for presenter notes"
            height={QR_SIZE_PX}
            src={`/api/notes-qr/${deckId}`}
            unoptimized
            width={QR_SIZE_PX}
          />
        </div>
        <p className="text-[10px] text-muted-foreground">
          Only you can open your notes.
        </p>
      </div>
      <PanelCard
        category={copied ? "Copied" : "Notes link"}
        icon={CopyIcon}
        label="Copy link"
        onClick={copyNotesLink}
        title={`Copy ${notesUrl}`}
      />
    </SidePanel>
  );
}
