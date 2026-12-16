/**
 * Client side of presenter sync: which slide the deck is on, shared between
 * the presenting tab and the notes views (phone, other devices) through the
 * server.
 *
 * Without care this flickers: a view hears the server repeat its own change,
 * or an older one that crossed with it, and jumps back before jumping
 * forward again. So every change carries the view's `source` id and the
 * server stamps it with an increasing `version`. A view:
 *
 * - ignores its own echoes,
 * - sends its changes one at a time, newest wins, so they arrive in order,
 * - holds other views' updates while its own change is on the way, then
 *   applies the newest one only if the server took it after its own,
 * - never sends a change it only received (that is how loops start).
 */

/**
 * Who sends a change. Only the presenting deck can start a presentation
 * again after it ended; a remote's late change cannot revive it.
 */
export type SyncRole = "deck" | "remote";

/** A slide change as the server streams it. */
export interface RemoteSlideState {
  ended?: boolean;
  slide: number;
  source?: string;
  /** 0-based beat on this slide. Missing means the first beat. */
  step?: number;
  total: number;
  version?: number;
  viewers?: number;
}

type FetchLike = (
  input: string,
  init: { body: string; headers: Record<string, string>; method: string }
) => Promise<{ json: () => Promise<unknown> }>;

const SOURCE_ID_BYTES = 12;

/**
 * Fired on window by the Exit button. The deck view ends the presentation
 * through its sync client, so "ended" is sent after any slide change still
 * on its way and cannot be overwritten by it. It calls preventDefault() to
 * say it handled the event.
 */
export const END_PRESENTATION_EVENT = "better-slides:end-presentation";

/** A random id for one open view, sent with each change it makes. */
export function createSourceId(): string {
  const bytes = new Uint8Array(SOURCE_ID_BYTES);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function readVersion(body: unknown): number | null {
  if (typeof body !== "object" || body === null) {
    return null;
  }
  const { version } = body as { version?: unknown };
  return typeof version === "number" ? version : null;
}

export class PresenterSyncClient {
  readonly source: string;
  private readonly endpoint: string;
  private readonly fetchImpl: FetchLike;
  private readonly onRemote: (state: RemoteSlideState) => void;
  private readonly role: SyncRole;
  /** Newest version the server gave one of this view's own changes. */
  private ownVersion = 0;
  private queued: { slide: number; step: number; total: number } | null = null;
  private sending = false;
  /** Newest update from another view that arrived while sending. */
  private held: RemoteSlideState | null = null;
  /** After end(), nothing else is sent: "ended" stays the last word. */
  private ended = false;

  constructor(options: {
    endpoint: string;
    fetchImpl?: FetchLike;
    onRemote: (state: RemoteSlideState) => void;
    /** "deck" for the presenting view, "remote" for notes views. */
    role?: SyncRole;
    source?: string;
  }) {
    this.endpoint = options.endpoint;
    this.role = options.role ?? "deck";
    this.onRemote = options.onRemote;
    this.source = options.source ?? createSourceId();
    this.fetchImpl =
      options.fetchImpl ?? ((input, init) => fetch(input, init) as never);
  }

  /** Tells the other views this view moved to `slide` at `step`. */
  publish(slide: number, total: number, step = 0): void {
    if (this.ended) {
      return;
    }
    this.queued = { slide, step, total };
    this.flush().catch(() => undefined);
  }

  /**
   * Ends the presentation for every view. It replaces any change not yet
   * sent and goes after one already on its way, so it always arrives last.
   */
  end(total: number): void {
    if (this.ended) {
      return;
    }
    this.queued = { slide: 0, step: 0, total };
    this.ended = true;
    this.flush().catch(() => undefined);
  }

  /** Handles an update from the server stream. */
  receive(state: RemoteSlideState): void {
    if (state.source === this.source) {
      this.ownVersion = Math.max(this.ownVersion, state.version ?? 0);
      return;
    }
    if (this.sending) {
      if (!this.held || (state.version ?? 0) >= (this.held.version ?? 0)) {
        this.held = state;
      }
      return;
    }
    if (state.version !== undefined && state.version <= this.ownVersion) {
      return;
    }
    this.onRemote(state);
  }

  private async flush(): Promise<void> {
    if (this.sending) {
      return;
    }
    this.sending = true;
    try {
      while (this.queued) {
        const next = this.queued;
        this.queued = null;
        try {
          const response = await this.fetchImpl(this.endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...next,
              role: this.role,
              source: this.source,
            }),
          });
          const version = readVersion(await response.json());
          if (version !== null) {
            this.ownVersion = Math.max(this.ownVersion, version);
          }
        } catch {
          // A failed send is not retried; the next change sends the slide.
        }
      }
    } finally {
      this.sending = false;
    }
    const held = this.held;
    this.held = null;
    if (held) {
      this.receive(held);
    }
  }
}

/**
 * For views synced over BroadcastChannel (same browser), which has no server
 * order: after moving to a slide, ignore other slides for a moment, since
 * they can only be messages sent before the move arrived.
 */
export class PendingSlideTarget {
  private target: number | null = null;
  private setAt = 0;
  private readonly graceMs: number;
  private readonly now: () => number;

  constructor(graceMs = 1000, now: () => number = Date.now) {
    this.graceMs = graceMs;
    this.now = now;
  }

  set(slide: number): void {
    this.target = slide;
    this.setAt = this.now();
  }

  /** Whether an incoming slide should be ignored as out of date. */
  shouldIgnore(slide: number): boolean {
    if (this.target === null) {
      return false;
    }
    if (slide === this.target || this.now() - this.setAt > this.graceMs) {
      this.target = null;
      return false;
    }
    return true;
  }
}
