"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { authClient } from "@/lib/auth-client";

const EMAIL_MAX_LENGTH = 254;
const HTTP_TOO_MANY_REQUESTS = 429;

type Status = "idle" | "sending" | "sent" | "error";

export function ResendVerification() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) {
      setStatus("error");
      setErrorMessage("Enter the email you signed up with.");
      return;
    }
    setStatus("sending");

    const { error } = await authClient.sendVerificationEmail({
      email: email.trim(),
      callbackURL: "/write",
    });

    if (error) {
      setStatus("error");
      setErrorMessage(
        error.status === HTTP_TOO_MANY_REQUESTS
          ? "Too many requests. Please wait a while before trying again."
          : "Couldn't send the email. Please try again."
      );
      return;
    }
    setStatus("sent");
  }

  return (
    <div className="space-y-6">
      <p className="text-muted-foreground text-sm leading-relaxed">
        We sent a verification link to{" "}
        {searchParams.get("email") ? (
          <span className="font-medium text-foreground">
            {searchParams.get("email")}
          </span>
        ) : (
          "your email"
        )}
        . Click it to activate your account. The link expires in 24 hours.
      </p>

      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        <div className="space-y-2">
          <Label htmlFor="email">Didn&apos;t get it? Resend to</Label>
          <Input
            autoComplete="email"
            id="email"
            maxLength={EMAIL_MAX_LENGTH}
            onChange={(e) => {
              setEmail(e.target.value);
              setStatus("idle");
            }}
            type="email"
            value={email}
          />
        </div>

        {status === "sent" && (
          <output className="block text-sm">
            If that account needs verifying, a new link is on its way. Check
            your spam folder too.
          </output>
        )}
        {status === "error" && (
          <p className="text-destructive text-sm" role="alert">
            {errorMessage}
          </p>
        )}

        <Button
          className="w-full"
          disabled={status === "sending"}
          type="submit"
          variant="outline"
        >
          {status === "sending" ? "Sending" : "Resend Verification Email"}
          {status === "sending" && <Spinner data-icon="inline-end" />}
        </Button>
      </form>
    </div>
  );
}
