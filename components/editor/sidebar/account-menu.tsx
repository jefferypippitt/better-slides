"use client";

import { CaretRightIcon, SignOutIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { authClient, signOut as authSignOut } from "@/lib/auth-client";

const SIGN_IN_PATH = "/sign-in";
const DELETE_ACCOUNT_FAILED = "Unable to delete account.";

interface SessionUser {
  email?: string;
  name?: string;
}

/**
 * The signed-in user, signing out and deleting the account, kept out of the
 * sidebar component. Deleting goes through the confirm dialog: open it with
 * onDeleteDialogOpenChange(true).
 */
export function useAccountActions() {
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    authClient
      .getSession()
      .then((result) => {
        setSessionUser(result.data?.user ?? null);
      })
      .catch(() => {
        setSessionUser(null);
      });
  }, []);

  async function signOut() {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    try {
      await authSignOut();
      window.location.href = SIGN_IN_PATH;
    } finally {
      setSigningOut(false);
    }
  }

  async function deleteAccount() {
    if (deleting) {
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      const result = await authClient.deleteUser();
      if (result.error) {
        setDeleteError(result.error.message || DELETE_ACCOUNT_FAILED);
        return;
      }
      window.location.href = SIGN_IN_PATH;
    } catch {
      setDeleteError(DELETE_ACCOUNT_FAILED);
    } finally {
      setDeleting(false);
    }
  }

  function onDeleteDialogOpenChange(open: boolean) {
    setDeleteDialogOpen(open);
    if (!open) {
      setDeleteError(null);
    }
  }

  return {
    deleteAccount,
    deleteDialogOpen,
    deleteError,
    deleting,
    onDeleteDialogOpenChange,
    sessionUser,
    signOut,
    signingOut,
  };
}

/**
 * The signed-in user at the foot of the sidebar, drawn like the other
 * sidebar rows. It opens a small menu beside the sidebar instead of a panel:
 * solid like the panels, not the glass dropdown.
 */
export function AccountMenu({
  onDeleteAccount,
  onSignOut,
  sessionUser,
  signingOut,
}: {
  /** Opens the confirm dialog; nothing is deleted from here. */
  onDeleteAccount: () => void;
  onSignOut: () => void;
  sessionUser: SessionUser | null;
  signingOut: boolean;
}) {
  const [open, setOpen] = useState(false);
  const userName = sessionUser?.name?.trim() || "Signed in";
  const userEmail = sessionUser?.email?.trim();

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <Item
          asChild
          className={`gap-1 p-0.5 text-left transition-colors ${
            open ? "bg-accent/40" : "hover:bg-accent/30"
          }`}
          size="xs"
          variant="outline"
        >
          <button aria-label="Account" type="button">
            <ItemContent className="min-w-0 gap-0 px-2 py-0.5">
              <ItemTitle className="w-full max-w-full truncate font-medium text-xs">
                {userName}
              </ItemTitle>
              {userEmail && (
                <ItemDescription className="truncate text-[10px]">
                  {userEmail}
                </ItemDescription>
              )}
            </ItemContent>
            <ItemActions>
              <span className="flex size-6 shrink-0 items-center justify-center text-muted-foreground">
                <CaretRightIcon
                  className={`transition-transform ${open ? "rotate-180" : ""}`}
                  size={12}
                />
              </span>
            </ItemActions>
          </button>
        </Item>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-48 gap-1.5 bg-background p-2"
        side="right"
        sideOffset={10}
      >
        <Button
          disabled={signingOut}
          onClick={onSignOut}
          size="sm"
          variant="outline"
        >
          <SignOutIcon data-icon="inline-start" />
          {signingOut ? "Signing Out…" : "Sign Out"}
        </Button>
        <Button
          onClick={() => {
            setOpen(false);
            onDeleteAccount();
          }}
          size="sm"
          variant="destructive"
        >
          Delete Account
        </Button>
      </PopoverContent>
    </Popover>
  );
}
