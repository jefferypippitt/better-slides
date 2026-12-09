"use client";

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
import { Button } from "@/components/ui/button";

interface WriteStyleDraftDialogProps {
  onCancel: () => void;
  onDiscard: () => void;
  onSave: () => void;
  open: boolean;
  /** What the unsaved changes are for, e.g. "the deck" or "Slide 3". */
  targetLabel: string;
}

/**
 * Asked before moving to another slide, deck or view while fonts or a
 * transition are tried but not saved, so a shuffle the user liked isn't lost.
 */
export function WriteStyleDraftDialog({
  onCancel,
  onDiscard,
  onSave,
  open,
  targetLabel,
}: WriteStyleDraftDialogProps) {
  return (
    <AlertDialog
      onOpenChange={(next) => {
        if (!next) {
          onCancel();
        }
      }}
      open={open}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Save your style changes?</AlertDialogTitle>
          <AlertDialogDescription>
            The fonts or transition you tried for {targetLabel} aren&apos;t
            saved yet.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button onClick={onDiscard} variant="outline">
            Discard
          </Button>
          <AlertDialogAction onClick={onSave}>Save</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
