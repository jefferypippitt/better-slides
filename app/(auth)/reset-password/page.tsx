import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Choose a new password for your Better Slides account.",
};

export default function ResetPasswordPage() {
  return (
    <AuthShell
      heading="Choose a new password"
      label="RESET PASSWORD"
      title="Set a new password"
    >
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
