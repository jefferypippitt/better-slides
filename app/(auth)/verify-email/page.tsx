import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { ResendVerification } from "@/components/auth/resend-verification";

export const metadata: Metadata = {
  title: "Verify Your Email",
  description:
    "Confirm your email address to activate your better-slides account.",
};

export default function VerifyEmailPage() {
  return (
    <AuthShell
      heading="Check your inbox"
      label="VERIFY EMAIL"
      title="One more step"
    >
      <Suspense>
        <ResendVerification />
      </Suspense>
    </AuthShell>
  );
}
