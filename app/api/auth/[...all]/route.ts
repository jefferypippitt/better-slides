import { toNextJsHandler } from "better-auth/next-js";
import { checkBotId } from "botid/server";

import { auth } from "@/lib/auth";

const handlers = toNextJsHandler(auth.handler);

// Must match the `protect` list in instrumentation-client.ts.
const BOT_PROTECTED_PATHS = new Set([
  "/api/auth/sign-up/email",
  "/api/auth/sign-in/email",
  "/api/auth/send-verification-email",
  "/api/auth/request-password-reset",
]);

export const { GET } = handlers;

export async function POST(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);

  // BotID needs Vercel's request context; skip it for self-hosted `next start`.
  if (BOT_PROTECTED_PATHS.has(pathname) && process.env.VERCEL) {
    const { isBot } = await checkBotId();
    if (isBot) {
      return Response.json(
        { code: "BOT_DETECTED", message: "Request blocked. Please try again." },
        { status: 403 }
      );
    }
  }

  return handlers.POST(request);
}
