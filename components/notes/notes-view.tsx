"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { DesktopNotesView } from "@/components/notes/desktop-notes-view";
import {
  type NotesViewProps,
  PhoneNotesView,
} from "@/components/notes/phone-notes-view";
import { useIsMobile } from "@/hooks/use-mobile";

/** How often an open notes view picks up notes edited in the editor. */
const NOTES_REFRESH_MS = 5000;

/**
 * Keeps the notes current while the view is open: notes are loaded on the
 * server, so re-fetch them now and then, and whenever the view comes back
 * into focus, instead of only when the page first loads.
 */
function useFreshNotes() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    };
    const timer = setInterval(refresh, NOTES_REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [router]);
}

export function NotesView(props: NotesViewProps) {
  const isMobile = useIsMobile();
  useFreshNotes();

  if (isMobile) {
    return <PhoneNotesView {...props} />;
  }

  return <DesktopNotesView {...props} />;
}
