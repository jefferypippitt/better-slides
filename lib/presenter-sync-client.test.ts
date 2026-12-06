import { describe, expect, it } from "vitest";

import {
  PendingSlideTarget,
  PresenterSyncClient,
  type RemoteSlideState,
} from "./presenter-sync-client";

/** A fake server: stamps versions in arrival order; sends wait until released. */
function createServer() {
  let version = 0;
  const sent: { slide: number; source: string }[] = [];
  const waiting: (() => void)[] = [];
  const fetchImpl = (_input: string, init: { body: string }) => {
    const body = JSON.parse(init.body) as { slide: number; source: string };
    return new Promise<{ json: () => Promise<unknown> }>((resolve) => {
      waiting.push(() => {
        version += 1;
        sent.push({ slide: body.slide, source: body.source });
        const stamped = version;
        resolve({ json: () => Promise.resolve({ version: stamped }) });
      });
    });
  };
  return {
    fetchImpl,
    sent,
    /** Lets the oldest waiting send reach the server. */
    async release() {
      waiting.shift()?.();
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
  };
}

function createClient(server: ReturnType<typeof createServer>) {
  const applied: number[] = [];
  const client = new PresenterSyncClient({
    endpoint: "/sync",
    fetchImpl: server.fetchImpl,
    onRemote: (state: RemoteSlideState) => applied.push(state.slide),
    source: "me",
  });
  return { applied, client };
}

describe("PresenterSyncClient", () => {
  it("ignores its own echo", () => {
    const { applied, client } = createClient(createServer());
    client.receive({ slide: 3, total: 9, source: "me", version: 4 });
    expect(applied).toEqual([]);
  });

  it("sends one change at a time, keeping only the newest queued", async () => {
    const server = createServer();
    const { client } = createClient(server);
    client.publish(2, 9);
    client.publish(3, 9);
    client.publish(4, 9);
    await server.release();
    await server.release();
    expect(server.sent.map((entry) => entry.slide)).toEqual([2, 4]);
  });

  it("does not jump back to an update that crossed with its own change", async () => {
    const server = createServer();
    const { applied, client } = createClient(server);
    client.publish(3, 9);
    // Another view's older change arrives while ours is on the way…
    client.receive({ slide: 2, total: 9, source: "phone", version: 1 });
    expect(applied).toEqual([]);
    // …and the server stamps ours after it (version 1), so it is dropped.
    await server.release();
    expect(applied).toEqual([]);
  });

  it("applies another view's change the server took after its own", async () => {
    const server = createServer();
    const { applied, client } = createClient(server);
    client.publish(3, 9);
    await server.release(); // ours is version 1
    client.receive({ slide: 5, total: 9, source: "phone", version: 2 });
    expect(applied).toEqual([5]);
  });

  it("ignores another view's update older than its own change", async () => {
    const server = createServer();
    const { applied, client } = createClient(server);
    client.publish(3, 9);
    await server.release(); // ours is version 1
    client.receive({ slide: 2, total: 9, source: "phone", version: 1 });
    expect(applied).toEqual([]);
  });
});

describe("PresenterSyncClient.end", () => {
  it("sends the end after a change already on its way", async () => {
    const server = createServer();
    const { client } = createClient(server);
    client.publish(3, 9);
    client.end(9);
    await server.release();
    await server.release();
    expect(server.sent.map((entry) => entry.slide)).toEqual([3, 0]);
  });

  it("replaces a change not yet sent, and sends nothing after", async () => {
    const server = createServer();
    const { client } = createClient(server);
    client.publish(3, 9);
    client.publish(4, 9);
    client.end(9);
    client.publish(5, 9);
    await server.release();
    await server.release();
    await server.release();
    expect(server.sent.map((entry) => entry.slide)).toEqual([3, 0]);
  });
});

describe("PendingSlideTarget", () => {
  it("ignores other slides until the target arrives or time runs out", () => {
    let now = 0;
    const pending = new PendingSlideTarget(1000, () => now);
    expect(pending.shouldIgnore(2)).toBe(false);
    pending.set(4);
    expect(pending.shouldIgnore(3)).toBe(true);
    expect(pending.shouldIgnore(4)).toBe(false);
    expect(pending.shouldIgnore(3)).toBe(false);
    pending.set(6);
    now = 1500;
    expect(pending.shouldIgnore(5)).toBe(false);
  });
});
