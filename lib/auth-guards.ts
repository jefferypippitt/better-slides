import { APIError } from "better-auth/api";

import { getNameError } from "./name-validation";
import { redis } from "./redis";

export function assertValidName(name: unknown): void {
  const message = getNameError(name);
  if (message) {
    throw new APIError("BAD_REQUEST", { message });
  }
}

interface RateLimitRecord {
  count: number;
  key: string;
  lastRequest: number;
}

const RATE_LIMIT_PREFIX = "auth-rl:";
// Longest custom rule window is 1 hour; keep keys a bit longer than that.
const RATE_LIMIT_TTL_SECONDS = 60 * 60 * 2;

/**
 * Upstash-backed storage for Better Auth's rate limiter. In-memory storage
 * is per serverless instance, so it barely limits anything in production.
 * Used via `rateLimit.customStorage` so sessions stay in Postgres.
 */
export const redisRateLimitStorage = {
  get: async (key: string): Promise<RateLimitRecord | null> =>
    await redis.get<RateLimitRecord>(`${RATE_LIMIT_PREFIX}${key}`),
  set: async (key: string, value: RateLimitRecord): Promise<void> => {
    await redis.set(`${RATE_LIMIT_PREFIX}${key}`, value, {
      ex: RATE_LIMIT_TTL_SECONDS,
    });
  },
};
