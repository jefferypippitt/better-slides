import { and, eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { deck } from "@/lib/db/schema";
import { isValidDeckShare } from "@/lib/deck-share";
import type { PresenterTokenScope } from "@/lib/presenter-token";
import { verifyPresenterToken } from "@/lib/presenter-token";
import { redis } from "@/lib/redis";

export const PRESENCE_TTL_MS = 10_000;
const SYNC_TTL_S = 86_400;

/**
 * Writes a slide change atomically: numbers it and stores it in one step, so
 * two changes arriving together are stored in the order they are numbered.
 * Once the presentation ended (slide 0), a remote's slide change that was
 * already on its way is rejected; only the deck starts it again.
 *
 * KEYS: sync state, version counter. ARGV: role, state JSON, TTL seconds.
 */
const WRITE_SYNC_STATE_SCRIPT = `
local current = redis.call("GET", KEYS[1])
local state = cjson.decode(ARGV[2])
if ARGV[1] == "remote" and state.slide ~= 0 and current then
  local ok, stored = pcall(cjson.decode, current)
  if ok and type(stored) == "table" and stored.slide == 0 then
    return -1
  end
end
local version = redis.call("INCR", KEYS[2])
state.version = version
redis.call("SET", KEYS[1], cjson.encode(state), "EX", ARGV[3])
redis.call("EXPIRE", KEYS[2], ARGV[3])
return version
`;
const REJECTED_AFTER_END = -1;

export interface SyncState {
  slide: number;
  /** Which open view made this change, so it can ignore its own echo. */
  source?: string;
  /** 0-based beat on this slide. */
  step?: number;
  total: number;
  /**
   * Increases with every change to this deck, in the order the server
   * received them, so views can ignore updates older than ones they made.
   */
  version?: number;
}

/** A view's id: letters, digits, "-" or "_", at most 64 characters. */
const SOURCE_ID_RE = /^[\w-]{1,64}$/;

export function syncKey(deckId: string): string {
  return `sync:${deckId}`;
}

function versionKey(deckId: string): string {
  return `sync-version:${deckId}`;
}

export function presenceKey(deckId: string): string {
  return `presence:${deckId}`;
}

export function getDeckId(request: NextRequest): string | null {
  const deckId = request.nextUrl.searchParams.get("deckId");
  return deckId?.trim() || null;
}

function isValidSyncField(value: unknown, minimum: number): value is number {
  return (
    typeof value === "number" && Number.isInteger(value) && value >= minimum
  );
}

async function canAccessDeck(userId: string, deckId: string): Promise<boolean> {
  const rows = await db
    .select({ id: deck.id })
    .from(deck)
    .where(and(eq(deck.id, deckId), eq(deck.userId, userId)))
    .limit(1);
  return rows[0]?.id !== undefined;
}

async function getDeckOwnerId(deckId: string): Promise<string | null> {
  const rows = await db
    .select({ userId: deck.userId })
    .from(deck)
    .where(eq(deck.id, deckId))
    .limit(1);
  return rows[0]?.userId ?? null;
}

export async function resolveOwnerUserId(
  request: NextRequest,
  deckId: string,
  requiredScope: PresenterTokenScope
): Promise<string | null> {
  const token = request.nextUrl.searchParams.get("pt");
  if (
    typeof token === "string" &&
    verifyPresenterToken(token, deckId, requiredScope)
  ) {
    return getDeckOwnerId(deckId);
  }
  // A team link only lets people follow along, never control the slides.
  const share = request.nextUrl.searchParams.get("share");
  if (
    requiredScope === "notes" &&
    share &&
    (await isValidDeckShare(deckId, share))
  ) {
    return getDeckOwnerId(deckId);
  }

  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (session) {
      const allowed = await canAccessDeck(session.user.id, deckId);
      if (allowed) {
        return session.user.id;
      }
    }
  } catch {
    // auth.api.getSession may throw for cross-origin requests
  }

  return null;
}

export async function getPresenterSyncResponse(
  request: NextRequest
): Promise<NextResponse> {
  const deckId = getDeckId(request);
  if (!deckId) {
    return NextResponse.json({ error: "Missing deckId" }, { status: 400 });
  }

  const ownerUserId = await resolveOwnerUserId(request, deckId, "notes");
  if (!ownerUserId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cid = request.nextUrl.searchParams.get("cid");
  const now = Date.now();

  if (cid) {
    await Promise.all([
      redis.zadd(presenceKey(deckId), { score: now, member: cid }),
      redis.zremrangebyscore(presenceKey(deckId), 0, now - PRESENCE_TTL_MS),
    ]);
  }

  const [state, viewers] = await Promise.all([
    redis.get<SyncState>(syncKey(deckId)),
    redis.zcard(presenceKey(deckId)),
  ]);

  if (state?.slide === 0) {
    return NextResponse.json({
      slide: 0,
      step: 0,
      total: state.total,
      viewers,
      ended: true,
    });
  }

  return NextResponse.json(
    state
      ? {
          slide: state.slide,
          step: state.step ?? 0,
          total: state.total,
          viewers,
        }
      : { slide: 1, step: 0, total: 1, viewers }
  );
}

export async function postPresenterSyncResponse(
  request: NextRequest
): Promise<NextResponse> {
  const deckId = getDeckId(request);
  if (!deckId) {
    return NextResponse.json({ error: "Missing deckId" }, { status: 400 });
  }

  const ownerUserId = await resolveOwnerUserId(request, deckId, "control");
  if (!ownerUserId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { role, slide, source, step, total } = (body ?? {}) as {
    role?: unknown;
    slide?: unknown;
    source?: unknown;
    step?: unknown;
    total?: unknown;
  };
  if (!(isValidSyncField(slide, 0) && isValidSyncField(total, 1))) {
    return NextResponse.json(
      {
        error:
          "slide must be a non-negative integer and total must be a positive integer",
      },
      { status: 400 }
    );
  }
  if (step !== undefined && !isValidSyncField(step, 0)) {
    return NextResponse.json(
      { error: "step must be a non-negative integer" },
      { status: 400 }
    );
  }

  const state: Omit<SyncState, "version"> = {
    slide,
    step: isValidSyncField(step, 0) ? step : 0,
    total,
    ...(typeof source === "string" && SOURCE_ID_RE.test(source)
      ? { source }
      : {}),
  };
  const version = await redis.eval<string[], number>(
    WRITE_SYNC_STATE_SCRIPT,
    [syncKey(deckId), versionKey(deckId)],
    [
      role === "remote" ? "remote" : "deck",
      JSON.stringify(state),
      String(SYNC_TTL_S),
    ]
  );
  if (version === REJECTED_AFTER_END) {
    return NextResponse.json({ ok: false, ended: true });
  }
  return NextResponse.json({ ok: true, version });
}
