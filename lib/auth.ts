import { waitUntil } from "@vercel/functions";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

import { assertValidName, redisRateLimitStorage } from "./auth-guards";
import { db } from "./db";
import { account, session, user, verification } from "./db/schema";
import { passwordResetEmail, sendEmail, verificationEmail } from "./email";

const ONE_HOUR_SECONDS = 60 * 60;
const FIFTEEN_MINUTES_SECONDS = 15 * 60;
const THIRTY_MINUTES_SECONDS = 30 * 60;
const ONE_DAY_SECONDS = 24 * ONE_HOUR_SECONDS;

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user,
      session,
      account,
      verification,
    },
  }),
  trustedOrigins: [
    "https://better-slides.com",
    "https://www.better-slides.com",
  ],
  emailAndPassword: {
    enabled: true,
    // Unverified accounts can't sign in; bots with fake emails never get in.
    requireEmailVerification: true,
    resetPasswordTokenExpiresIn: THIRTY_MINUTES_SECONDS,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user: { email }, url }) => {
      await sendEmail({ to: email, ...passwordResetEmail(url) });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    // Unverified users who try to sign in get a fresh link.
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: ONE_DAY_SECONDS,
    sendVerificationEmail: async ({ user: { email }, url }) => {
      await sendEmail({ to: email, ...verificationEmail(url) });
    },
  },
  advanced: {
    // Send email after responding: faster responses, and response timing
    // can't reveal whether an account exists.
    backgroundTasks: {
      handler: waitUntil,
    },
  },
  user: {
    deleteUser: {
      enabled: true,
    },
  },
  rateLimit: {
    enabled: process.env.NODE_ENV === "production",
    window: 60,
    max: 100,
    customStorage: redisRateLimitStorage,
    customRules: {
      "/sign-up/email": { window: ONE_HOUR_SECONDS, max: 3 },
      "/sign-in/email": { window: FIFTEEN_MINUTES_SECONDS, max: 10 },
      // Email-sending endpoints: keep bots from using our domain to spam.
      "/send-verification-email": { window: ONE_HOUR_SECONDS, max: 3 },
      "/request-password-reset": { window: ONE_HOUR_SECONDS, max: 3 },
      "/reset-password": { window: FIFTEEN_MINUTES_SECONDS, max: 5 },
      "/update-user": { window: 60, max: 10 },
      "/change-password": { window: FIFTEEN_MINUTES_SECONDS, max: 5 },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: (newUser) => {
          assertValidName(newUser.name);
          return Promise.resolve({
            data: { ...newUser, name: newUser.name.trim() },
          });
        },
      },
      update: {
        before: (data) => {
          if (data.name !== undefined) {
            assertValidName(data.name);
          }
          return Promise.resolve();
        },
      },
    },
  },
});

export type Session = typeof auth.$Infer.Session;
