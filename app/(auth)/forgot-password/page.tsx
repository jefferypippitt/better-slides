import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "Forgot Password",
  description: "Reset your better-slides password.",
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      heading="Forgot your password?"
      label="RESET PASSWORD"
      title="We'll email you a link"
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
