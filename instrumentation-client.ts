import { initBotId } from "botid/client/core";

// Paths must match BOT_PROTECTED_PATHS in app/api/auth/[...all]/route.ts.
initBotId({
  protect: [
    { path: "/api/auth/sign-up/email", method: "POST" },
    { path: "/api/auth/sign-in/email", method: "POST" },
    { path: "/api/auth/send-verification-email", method: "POST" },
    { path: "/api/auth/request-password-reset", method: "POST" },
  ],
});
