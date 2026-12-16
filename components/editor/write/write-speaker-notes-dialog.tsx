"use client";

import { Microphone } from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import type { SlideLayout } from "@/lib/decks";

export const NOTES_DIALOG_ID = "slide-notes-dialog";

interface WriteSpeakerNotesDialogProps {
  dictatingNotes: boolean;
  notesDialogOpen: boolean;
  notesMaxLength: number;
  notesSpeechError: string | null;
  onClearNotes: () => void;
  onClose: () => void;
  onNotesChange: (value: string) => void;
  onNotesDialogOpenChange: (open: boolean) => void;
  onToggleDictation: () => void;
  slide: SlideLayout | undefined;
  slideIndexLabel: number;
  speechSupported: boolean;
}

export function WriteSpeakerNotesDialog({
  dictatingNotes,
  notesDialogOpen,
  notesMaxLength,
  notesSpeechError,
  onClearNotes,
  onClose,
  onNotesDialogOpenChange,
  onNotesChange,
  onToggleDictation,
  slide,
  slideIndexLabel,
  speechSupported,
}: WriteSpeakerNotesDialogProps) {
  const notes = slide?.speakerNotes ?? "";
  const nearLimit = notes.length >= notesMaxLength * 0.9;
  return (
    <Dialog onOpenChange={onNotesDialogOpenChange} open={notesDialogOpen}>
      <DialogContent className="max-w-xl" id={NOTES_DIALOG_ID}>
        <DialogHeader>
          <DialogTitle>Slide Notes for {slideIndexLabel + 1}</DialogTitle>
          {/* Screen readers still get a description; it is not shown. */}
          <DialogDescription className="sr-only">
            Presenter notes for slide {slideIndexLabel + 1}.
          </DialogDescription>
        </DialogHeader>

        {slide && (
          <InputGroup className="h-auto">
            <InputGroupAddon align="block-start" className="border-b">
              <InputGroupText>Speech To Text</InputGroupText>
              <InputGroupButton
                aria-label={
                  dictatingNotes
                    ? "Stop speech dictation"
                    : "Start speech dictation"
                }
                className="ml-auto"
                disabled={!speechSupported}
                onClick={onToggleDictation}
                size="icon-xs"
                title={dictatingNotes ? "Stop dictation" : "Start dictation"}
                variant="outline"
              >
                {dictatingNotes ? (
                  <Spinner className="size-3.5" />
                ) : (
                  <Microphone size={12} />
                )}
              </InputGroupButton>
            </InputGroupAddon>
            <InputGroupTextarea
              className="max-h-[400px] min-h-[220px] resize-none overflow-y-auto"
              maxLength={notesMaxLength}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder="What to say on this slide. A line that is only +++ waits for the next click."
              value={notes}
            />
            <InputGroupAddon align="block-end" className="border-t">
              {notesSpeechError && (
                <InputGroupText className="text-destructive">
                  {notesSpeechError}
                </InputGroupText>
              )}
              <InputGroupText
                className={nearLimit ? "text-destructive text-xs" : "text-xs"}
              >
                {notes.length} / {notesMaxLength}
              </InputGroupText>
              <InputGroupButton
                className="ml-auto"
                onClick={onClearNotes}
                size="sm"
                variant="outline"
              >
                Clear
              </InputGroupButton>
              <InputGroupButton onClick={onClose} size="sm" variant="default">
                Done
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        )}
      </DialogContent>
    </Dialog>
  );
}
