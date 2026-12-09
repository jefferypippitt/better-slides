"use client";

import {
  ArrowsClockwiseIcon,
  CopyIcon,
  LinkBreakIcon,
  LinkIcon,
  NotebookIcon,
} from "@phosphor-icons/react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { PanelCard, SidePanel } from "@/components/editor/sidebar/panel-card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Spinner } from "@/components/ui/spinner";
import {
  createFollowLinkAction,
  getTeamLinkAction,
  resetTeamLinkAction,
  stopTeamLinkAction,
} from "@/server/actions/notes-links";

export const PRESENTER_PANEL_ID = "deck-presenter-panel";

const PUBLIC_NOTES_BASE_URL = process.env.NEXT_PUBLIC_NOTES_BASE_URL?.trim();
const TRAILING_SLASH_RE = /\/+$/;
/** How long "Copied" shows after copying a link. */
const COPIED_FEEDBACK_MS = 1800;
const QR_SIZE_PX = 160;

/** The full address for a notes path, so it opens on another device. */
function toNotesUrl(path: string): string {
  const baseUrl = PUBLIC_NOTES_BASE_URL || window.location.origin;
  return `${baseUrl.replace(TRAILING_SLASH_RE, "")}${path}`;
}

/**
 * Copies a link that is still being made on the server. Safari only allows
 * a clipboard write during the click, so the link goes in as a promise.
 */
async function copyPendingLink(pathPromise: Promise<string>): Promise<void> {
  const urlPromise = pathPromise.then(toNotesUrl);
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard.write) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/plain": urlPromise.then(
            (url) => new Blob([url], { type: "text/plain" })
          ),
        }),
      ]);
      return;
    } catch {
      // Fall back to writing the text once it's ready.
    }
  }
  await navigator.clipboard.writeText(await urlPromise);
}

/** "Copied" for a moment after a successful copy. */
function useCopiedFlag() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copied]);
  return [copied, setCopied] as const;
}

/**
 * Tools for presenting a saved deck, opened from the Presenter row: a
 * speaker-notes window, a follow-along QR code and link for one talk, and a
 * team link that lasts until it's reset or stopped.
 */
export function PresenterPanel({ deckId }: { deckId: string }) {
  return (
    <SidePanel id={PRESENTER_PANEL_ID} label="Presenter">
      <FollowAlongSection deckId={deckId} />
      <PanelCard
        category="Speaker notes"
        href={`/notes/${deckId}?mode=window`}
        icon={NotebookIcon}
        label="Open notes in new window"
      />
      <TeamLinkSection deckId={deckId} />
    </SidePanel>
  );
}

/** QR code and link for one talk: anyone with them can follow for 2 hours. */
function FollowAlongSection({ deckId }: { deckId: string }) {
  const [copying, setCopying] = useState(false);
  const [copied, setCopied] = useCopiedFlag();

  async function copyFollowLink() {
    setCopying(true);
    try {
      await copyPendingLink(createFollowLinkAction(deckId));
      setCopied(true);
    } catch {
      setCopied(false);
    } finally {
      setCopying(false);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-2 rounded-md border p-2">
        <span>
          <span className="block text-[10px] text-muted-foreground">
            Scan to follow
          </span>
          <span className="block font-medium text-xs">
            Follow along on phone
          </span>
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
      </div>
      <PanelCard
        busy={copying}
        category={copied ? "Copied" : "Follow link"}
        icon={CopyIcon}
        label="Copy link"
        onClick={copyFollowLink}
        title="Copy a link anyone can use to follow your notes for 2 hours"
      />
    </>
  );
}

type TeamLinkConfirm = "reset" | "stop";

const CONFIRM_COPY: Record<
  TeamLinkConfirm,
  { action: string; description: string; title: string }
> = {
  reset: {
    action: "Reset Link",
    description:
      "Anyone using the current team link loses access. Share the new link with your team.",
    title: "Reset team link?",
  },
  stop: {
    action: "Stop Sharing",
    description:
      "Anyone using the team link loses access. You can create a new link later.",
    title: "Stop sharing your notes?",
  },
};

/** The deck's team link: fetched when the panel opens, then kept in step. */
function useTeamLink(deckId: string) {
  // undefined while loading; null when the deck isn't shared.
  const [path, setPath] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setPath(undefined);
    getTeamLinkAction(deckId)
      .then((next) => {
        if (!cancelled) {
          setPath(next);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPath(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [deckId]);

  async function run<T>(work: () => Promise<T>): Promise<T> {
    setBusy(true);
    try {
      return await work();
    } finally {
      setBusy(false);
    }
  }

  return {
    busy,
    loading: path === undefined,
    path: path ?? null,
    /** Creates or replaces the link, copying the new one. */
    reset: () =>
      run(async () => {
        const next = resetTeamLinkAction(deckId);
        await copyPendingLink(next);
        setPath(await next);
      }),
    stop: () =>
      run(async () => {
        await stopTeamLinkAction(deckId);
        setPath(null);
      }),
  };
}

/** A link for the team that lasts until the owner resets or stops it. */
function TeamLinkSection({ deckId }: { deckId: string }) {
  const team = useTeamLink(deckId);
  const [copied, setCopied] = useCopiedFlag();
  const [confirm, setConfirm] = useState<TeamLinkConfirm | null>(null);

  async function createLink() {
    try {
      await team.reset();
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  async function copyLink() {
    if (!team.path) {
      return;
    }
    try {
      await navigator.clipboard.writeText(toNotesUrl(team.path));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  async function confirmAction() {
    if (!confirm) {
      return;
    }
    try {
      if (confirm === "reset") {
        await team.reset();
        setCopied(true);
      } else {
        await team.stop();
      }
      setConfirm(null);
    } catch {
      // Leave the dialog open so the user can try again.
    }
  }

  const dialog = confirm ? CONFIRM_COPY[confirm] : null;

  return (
    <>
      {team.path ? (
        <>
          <PanelCard
            category={copied ? "Copied" : "Team link"}
            icon={CopyIcon}
            label="Copy team link"
            onClick={copyLink}
            title="Copy the team link to your notes"
          />
          <PanelCard
            category="New link"
            icon={ArrowsClockwiseIcon}
            label="Reset link"
            onClick={() => setConfirm("reset")}
            title="Replace the team link; the old one stops working"
          />
          <PanelCard
            category="Team link"
            icon={LinkBreakIcon}
            label="Stop sharing"
            onClick={() => setConfirm("stop")}
            title="Turn off the team link"
            tone="warning"
          />
        </>
      ) : (
        <PanelCard
          busy={team.loading || team.busy}
          category={copied ? "Copied" : "Team link"}
          icon={LinkIcon}
          label={team.busy ? "Creating" : "Create team link"}
          onClick={createLink}
          title="Create a link your team can use to follow your notes until you turn it off"
        />
      )}

      <AlertDialog
        onOpenChange={(open) => {
          if (!(open || team.busy)) {
            setConfirm(null);
          }
        }}
        open={dialog !== null}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{dialog?.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {dialog?.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={team.busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={team.busy}
              onClick={async (event) => {
                event.preventDefault();
                await confirmAction();
              }}
              variant={confirm === "stop" ? "destructive" : "default"}
            >
              {dialog?.action}
              {team.busy && <Spinner data-icon="inline-end" />}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
