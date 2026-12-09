"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { authClient } from "@/lib/auth-client";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_MAX_LENGTH = 254;
const HTTP_TOO_MANY_REQUESTS = 429;

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const trimmed = email.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setError("Enter a valid email address.");
      return;
    }
    setLoading(true);

    const result = await authClient.requestPasswordReset({
      email: trimmed,
      redirectTo: "/reset-password",
    });
    setLoading(false);

    if (result.error) {
      setError(
        result.error.status === HTTP_TOO_MANY_REQUESTS
          ? "Too many requests. Please wait a while before trying again."
          : "Couldn't send the reset email. Please try again."
      );
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <output className="block text-sm leading-relaxed">
        If an account exists for{" "}
        <span className="font-medium">{email.trim()}</span>, a reset link is on
        its way. It expires in 30 minutes. Check your spam folder too.
      </output>
    );
  }

  return (
    <form className="space-y-4" noValidate onSubmit={handleSubmit}>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          aria-describedby={error ? "email-error" : undefined}
          aria-invalid={!!error}
          autoComplete="email"
          id="email"
          maxLength={EMAIL_MAX_LENGTH}
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
          }}
          type="email"
          value={email}
        />
        {error && (
          <p className="text-destructive text-xs" id="email-error" role="alert">
            {error}
          </p>
        )}
      </div>

      <Button className="w-full" disabled={loading} type="submit">
        {loading ? "Sending" : "Send Reset Link"}
        {loading && <Spinner data-icon="inline-end" />}
      </Button>
    </form>
  );
}
