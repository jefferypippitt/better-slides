import { redis } from "./redis";

const RATE_LIMIT_PREFIX = "rl:";

/**
 * Counts a hit and sets the window's expiry in one step, so a key can never
 * be left without a TTL (which would block the user for good).
 */
const INCREMENT_SCRIPT = `
local count = redis.call("INCR", KEYS[1])
if count == 1 then
  redis.call("EXPIRE", KEYS[1], ARGV[1])
end
return count
`;

/**
 * Fixed-window rate limit in Redis: true when this hit is over `max` for the
 * window. Every attempt counts, including ones that fail later.
 *
 * Fails open, like the auth rate limits: if Redis is unreachable the request
 * goes through rather than the app breaking. Hard limits that must hold (the
 * deck cap) are enforced in Postgres instead.
 */
export async function isRateLimited(
  key: string,
  max: number,
  windowSeconds: number
): Promise<boolean> {
  try {
    const count = await redis.eval<[number], number>(
      INCREMENT_SCRIPT,
      [`${RATE_LIMIT_PREFIX}${key}`],
      [windowSeconds]
    );
    return count > max;
  } catch {
    return false;
  }
}
