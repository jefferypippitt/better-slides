"use client";

import { CaretUpDown, SignOut, Trash } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface SessionUser {
  email?: string;
  name?: string;
}

interface UserMenuProps {
  onDeleteAccount: () => void;
  onSignOut: () => void;
  sessionUser: SessionUser | null;
  signingOut: boolean;
}

export function UserMenu({
  onDeleteAccount,
  onSignOut,
  sessionUser,
  signingOut,
}: UserMenuProps) {
  const userName = sessionUser?.name?.trim() || "Signed in";
  const userEmail = sessionUser?.email?.trim();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          className="h-auto w-full justify-start gap-2 px-3 py-2"
          variant="ghost"
        >
          <div className="grid flex-1 text-left text-sm leading-tight">
            <span className="truncate font-medium">{userName}</span>
            {userEmail && (
              <span className="truncate text-muted-foreground text-xs">
                {userEmail}
              </span>
            )}
          </div>
          <CaretUpDown />
        </Button>
      </DropdownMenuTrigger>
      {/* Opens beside the sidebar like the Typeset menus, bottom edges
          aligned since the button sits at the bottom. The button already
          shows the name and email, so the menu doesn't repeat them. */}
      <DropdownMenuContent
        align="end"
        className="w-auto min-w-48"
        side="right"
        sideOffset={10}
      >
        <DropdownMenuItem onClick={onDeleteAccount} variant="destructive">
          <Trash />
          Delete Account
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={signingOut} onClick={onSignOut}>
          <SignOut />
          {signingOut ? "Signing Out…" : "Sign Out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
