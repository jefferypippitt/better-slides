import { Resend } from "resend";

// Must be on a domain verified in the Resend account that owns RESEND_API_KEY.
const FROM_ADDRESS =
  process.env.EMAIL_FROM ?? "Better Slides <noreply@better-slides.com>";

let resendClient: Resend | undefined;

function getResend(): Resend {
  if (!resendClient) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      throw new Error("RESEND_API_KEY is not set; cannot send email.");
    }
    resendClient = new Resend(apiKey);
  }
  return resendClient;
}

interface EmailContent {
  html: string;
  subject: string;
  text: string;
}

interface SendEmailInput extends EmailContent {
  to: string;
}

export async function sendEmail({
  to,
  subject,
  html,
  text,
}: SendEmailInput): Promise<void> {
  const { error } = await getResend().emails.send({
    from: FROM_ADDRESS,
    to,
    subject,
    html,
    text,
  });
  if (error) {
    throw new Error(`Resend failed to send "${subject}": ${error.message}`);
  }
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const HTML_ESCAPE_PATTERN = /[&<>"']/g;

function escapeHtml(value: string): string {
  return value.replace(
    HTML_ESCAPE_PATTERN,
    (char) => HTML_ESCAPES[char] ?? char
  );
}

interface ActionEmailInput {
  buttonLabel: string;
  footer: string;
  heading: string;
  intro: string;
  subject: string;
  url: string;
}

// Deliberately never includes the user's name: spam signups put ad links
// in the name field so they get echoed into outgoing email.
function buildActionEmail({
  subject,
  heading,
  intro,
  buttonLabel,
  url,
  footer,
}: ActionEmailInput): EmailContent {
  const safeUrl = escapeHtml(url);
  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#111;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;background:#fff;border:1px solid #e5e5e5;">
      <tr><td style="padding:32px;">
        <p style="margin:0 0 24px;font-family:monospace;font-size:11px;letter-spacing:0.12em;color:#737373;">BETTER SLIDES</p>
        <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;">${escapeHtml(heading)}</h1>
        <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#404040;">${escapeHtml(intro)}</p>
        <a href="${safeUrl}" style="display:inline-block;padding:12px 20px;background:#111;color:#fff;text-decoration:none;font-size:14px;font-weight:600;">${escapeHtml(buttonLabel)}</a>
        <p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#737373;">Or paste this link into your browser:<br><a href="${safeUrl}" style="color:#404040;word-break:break-all;">${safeUrl}</a></p>
        <p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#737373;">${escapeHtml(footer)}</p>
      </td></tr>
    </table>
  </body>
</html>`;
  const text = `${heading}\n\n${intro}\n\n${buttonLabel}: ${url}\n\n${footer}`;
  return { subject, html, text };
}

export function verificationEmail(url: string): EmailContent {
  return buildActionEmail({
    subject: "Verify your email for Better Slides",
    heading: "Confirm your email address",
    intro:
      "Thanks for signing up. Click the button below to verify your email and start building decks.",
    buttonLabel: "Verify email",
    url,
    footer:
      "This link expires in 24 hours. If you didn't create a Better Slides account, you can ignore this email.",
  });
}

export function passwordResetEmail(url: string): EmailContent {
  return buildActionEmail({
    subject: "Reset your Better Slides password",
    heading: "Reset your password",
    intro:
      "We received a request to reset your password. Click the button below to choose a new one.",
    buttonLabel: "Reset password",
    url,
    footer:
      "This link expires in 30 minutes. If you didn't request a reset, you can ignore this email; your password won't change.",
  });
}
