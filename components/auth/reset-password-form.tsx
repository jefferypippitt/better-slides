"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { authClient } from "@/lib/auth-client";

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;
const HTTP_TOO_MANY_REQUESTS = 429;

function validatePasswords(password: string, confirm: string): string {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer.`;
  }
  if (password !== confirm) {
    return "Passwords do not match.";
  }
  return "";
}

function InvalidLink() {
  return (
    <p className="text-sm leading-relaxed" role="alert">
      This reset link is invalid or has expired.{" "}
      <Link className="underline underline-offset-4" href="/forgot-password">
        Request a new one
      </Link>
      .
    </p>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const hasLinkError = searchParams.get("error") !== null;

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [tokenRejected, setTokenRejected] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!token || hasLinkError || tokenRejected) {
    return <InvalidLink />;
  }
  const resetToken = token;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validationError = validatePasswords(password, confirm);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError("");
    setLoading(true);

    const result = await authClient.resetPassword({
      newPassword: password,
      token: resetToken,
    });
    setLoading(false);

    if (result.error) {
      if (result.error.status === HTTP_TOO_MANY_REQUESTS) {
        setError("Too many attempts. Please wait a while and try again.");
      } else if (result.error.code === "INVALID_TOKEN") {
        setTokenRejected(true);
      } else {
        setError(result.error.message ?? "Couldn't reset your password.");
      }
      return;
    }

    router.push("/sign-in?reset=1");
  }

  return (
    <form className="space-y-4" noValidate onSubmit={handleSubmit}>
      <div className="space-y-2">
        <Label htmlFor="password">New password</Label>
        <Input
          autoComplete="new-password"
          id="password"
          maxLength={PASSWORD_MAX_LENGTH}
          onChange={(e) => setPassword(e.target.value)}
          type="password"
          value={password}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="confirm-password">Confirm new password</Label>
        <Input
          autoComplete="new-password"
          id="confirm-password"
          maxLength={PASSWORD_MAX_LENGTH}
          onChange={(e) => setConfirm(e.target.value)}
          type="password"
          value={confirm}
        />
      </div>

      {error && (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      )}

      <Button className="w-full" disabled={loading} type="submit">
        {loading ? "Saving" : "Set New Password"}
        {loading && <Spinner data-icon="inline-end" />}
      </Button>
    </form>
  );
}
