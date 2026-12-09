import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockSelectLimit } = vi.hoisted(() => ({
  mockSelectLimit: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    select: () => ({
      from: () => ({ where: () => ({ limit: mockSelectLimit }) }),
    }),
  },
}));

import { createShareId, isValidDeckShare, notesSharePath } from "./deck-share";

const DECK_ID = "deck-1";
const SHARE_ID_LENGTH = 32;
const SAMPLE_SIZE = 200;
const URL_SAFE_RE = /^[\w-]+$/;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createShareId", () => {
  it("makes long, URL-safe, unique ids", () => {
    const ids = new Set(
      Array.from({ length: SAMPLE_SIZE }, () => createShareId())
    );
    expect(ids.size).toBe(SAMPLE_SIZE);
    for (const id of ids) {
      expect(id).toMatch(URL_SAFE_RE);
      expect(id).toHaveLength(SHARE_ID_LENGTH);
    }
  });
});

describe("notesSharePath", () => {
  it("points at the deck's notes with the share id", () => {
    expect(notesSharePath(DECK_ID, "abc")).toBe("/notes/deck-1?share=abc");
  });
});

describe("isValidDeckShare", () => {
  it("accepts the deck's current share id", async () => {
    mockSelectLimit.mockResolvedValueOnce([{ shareId: "current" }]);
    expect(await isValidDeckShare(DECK_ID, "current")).toBe(true);
  });

  it("rejects an old share id after a reset", async () => {
    mockSelectLimit.mockResolvedValueOnce([{ shareId: "new-one" }]);
    expect(await isValidDeckShare(DECK_ID, "old-one")).toBe(false);
  });

  it("rejects every link once sharing is stopped", async () => {
    mockSelectLimit.mockResolvedValueOnce([]);
    expect(await isValidDeckShare(DECK_ID, "current")).toBe(false);
  });

  it("rejects an empty share id without a lookup", async () => {
    expect(await isValidDeckShare(DECK_ID, "")).toBe(false);
    expect(mockSelectLimit).not.toHaveBeenCalled();
  });
});
