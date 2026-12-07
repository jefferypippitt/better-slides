import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockGetSession,
  mockGetDeck,
  mockUpdateDeck,
  mockDeleteDeck,
  mockSaveDeck,
  mockIsRateLimited,
} = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockGetDeck: vi.fn(),
  mockUpdateDeck: vi.fn(),
  mockDeleteDeck: vi.fn(),
  mockSaveDeck: vi.fn(),
  mockIsRateLimited: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: vi.fn().mockResolvedValue(new Headers()),
}));

vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mockGetSession } },
}));

vi.mock("@/lib/decks", () => ({
  getDeck: mockGetDeck,
  updateDeck: mockUpdateDeck,
  deleteDeck: mockDeleteDeck,
  saveDeck: mockSaveDeck,
}));

vi.mock("@/lib/rate-limit", () => ({
  isRateLimited: mockIsRateLimited,
}));

import { UserFacingError } from "@/lib/action-result";
import {
  DECK_LIMIT_MESSAGE,
  DECK_TITLE_MAX_LENGTH,
  MAX_BOXES_PER_SLIDE,
  MAX_SLIDES_PER_DECK,
  STATIC_TEXT_MAX_LENGTH,
} from "@/lib/deck-limits";
import type { SlideLayout } from "@/lib/decks";
import {
  createDeckAction,
  deleteDeckAction,
  updateDeckAction,
} from "@/server/actions/decks";

const OWNER_ID = "user-owner";
const OTHER_USER_ID = "user-other";
const DECK_ID = "deck-1";

beforeEach(() => {
  vi.clearAllMocks();
  mockIsRateLimited.mockResolvedValue(false);
});

describe("updateDeckAction", () => {
  it("throws when there is no session", async () => {
    mockGetSession.mockResolvedValue(null);
    await expect(
      updateDeckAction(DECK_ID, { title: "New title" })
    ).rejects.toThrow("Unauthorized");
    expect(mockUpdateDeck).not.toHaveBeenCalled();
  });

  it("throws and does not call updateDeck when the deck belongs to another user", async () => {
    mockGetSession.mockResolvedValue({ user: { id: OTHER_USER_ID } });
    mockGetDeck.mockResolvedValue({ id: DECK_ID, userId: OWNER_ID });
    await expect(
      updateDeckAction(DECK_ID, { title: "New title" })
    ).rejects.toThrow("Not found");
    expect(mockUpdateDeck).not.toHaveBeenCalled();
  });

  it("calls updateDeck with the session's own userId for the owner's own deck", async () => {
    mockGetSession.mockResolvedValue({ user: { id: OWNER_ID } });
    mockGetDeck.mockResolvedValue({ id: DECK_ID, userId: OWNER_ID });
    mockUpdateDeck.mockResolvedValue({
      id: DECK_ID,
      userId: OWNER_ID,
      title: "New title",
    });
    await updateDeckAction(DECK_ID, { title: "New title" });
    expect(mockUpdateDeck).toHaveBeenCalledWith(DECK_ID, OWNER_ID, {
      title: "New title",
    });
  });
});

describe("updateDeckAction slide limits", () => {
  const box = { id: "box", x: 0, y: 0, w: 10, h: 10 };
  const slideWith = (canvasLayout: SlideLayout["canvasLayout"]) => ({
    id: "slide",
    canvasLayout,
  });

  beforeEach(() => {
    mockGetSession.mockResolvedValue({ user: { id: OWNER_ID } });
    mockGetDeck.mockResolvedValue({ id: DECK_ID, userId: OWNER_ID });
  });

  it("rejects more slides than the per-deck limit", async () => {
    const slides = Array.from({ length: MAX_SLIDES_PER_DECK + 1 }, () =>
      slideWith([])
    );
    const result = await updateDeckAction(DECK_ID, { slides });
    expect(result).toMatchObject({ ok: false });
    expect(!result.ok && result.error).toContain("slides");
    expect(mockUpdateDeck).not.toHaveBeenCalled();
  });

  it("rejects more elements than the per-slide limit", async () => {
    const boxes = Array.from({ length: MAX_BOXES_PER_SLIDE + 1 }, () => box);
    const result = await updateDeckAction(DECK_ID, {
      slides: [slideWith(boxes)],
    });
    expect(!result.ok && result.error).toContain("elements");
    expect(mockUpdateDeck).not.toHaveBeenCalled();
  });

  it("rejects text boxes over the length limit", async () => {
    const longText = {
      ...box,
      kind: "text" as const,
      staticText: "a".repeat(STATIC_TEXT_MAX_LENGTH + 1),
    };
    const result = await updateDeckAction(DECK_ID, {
      slides: [slideWith([longText])],
    });
    expect(!result.ok && result.error).toContain("Text boxes");
    expect(mockUpdateDeck).not.toHaveBeenCalled();
  });
});

describe("deleteDeckAction", () => {
  it("throws and does not call deleteDeck when the deck belongs to another user", async () => {
    mockGetSession.mockResolvedValue({ user: { id: OTHER_USER_ID } });
    mockGetDeck.mockResolvedValue({ id: DECK_ID, userId: OWNER_ID });
    await expect(deleteDeckAction(DECK_ID)).rejects.toThrow("Not found");
    expect(mockDeleteDeck).not.toHaveBeenCalled();
  });

  it("calls deleteDeck with the session's own userId for the owner's own deck", async () => {
    mockGetSession.mockResolvedValue({ user: { id: OWNER_ID } });
    mockGetDeck.mockResolvedValue({ id: DECK_ID, userId: OWNER_ID });
    await deleteDeckAction(DECK_ID);
    expect(mockDeleteDeck).toHaveBeenCalledWith(DECK_ID, OWNER_ID);
  });
});

describe("deck names", () => {
  beforeEach(() => {
    mockGetSession.mockResolvedValue({ user: { id: OWNER_ID } });
    mockGetDeck.mockResolvedValue({ id: DECK_ID, userId: OWNER_ID });
    mockUpdateDeck.mockImplementation((_id, _user, updates) => ({
      id: DECK_ID,
      ...updates,
    }));
  });

  it("stores the name trimmed", async () => {
    await updateDeckAction(DECK_ID, { title: "  Talk  " });
    expect(mockUpdateDeck).toHaveBeenCalledWith(DECK_ID, OWNER_ID, {
      title: "Talk",
    });
  });

  it.each([
    ["blank", "   ", "empty"],
    ["too long", "a".repeat(DECK_TITLE_MAX_LENGTH + 1), "characters"],
    ["a line break", "Line\nbreak", "control characters"],
  ])("rejects a name that is %s", async (_label, title, message) => {
    const result = await updateDeckAction(DECK_ID, { title });
    expect(!result.ok && result.error).toContain(message);
    expect(mockUpdateDeck).not.toHaveBeenCalled();
  });

  it("counts an emoji as one character", async () => {
    const title = "🚀".repeat(DECK_TITLE_MAX_LENGTH);
    const result = await updateDeckAction(DECK_ID, { title });
    expect(result.ok).toBe(true);
  });

  it("rejects a name that isn't a string", async () => {
    const result = await updateDeckAction(DECK_ID, {
      title: 42 as unknown as string,
    });
    expect(result.ok).toBe(false);
  });
});

describe("createDeckAction", () => {
  beforeEach(() => {
    mockGetSession.mockResolvedValue({ user: { id: OWNER_ID } });
    mockSaveDeck.mockImplementation((data) => ({ id: DECK_ID, ...data }));
  });

  it("throws when there is no session", async () => {
    mockGetSession.mockResolvedValue(null);
    await expect(createDeckAction()).rejects.toThrow("Unauthorized");
    expect(mockSaveDeck).not.toHaveBeenCalled();
  });

  it("creates the deck for the session's own user", async () => {
    const result = await createDeckAction({ title: "Talk" });
    expect(result.ok).toBe(true);
    expect(mockSaveDeck).toHaveBeenCalledWith(
      expect.objectContaining({ userId: OWNER_ID, title: "Talk" })
    );
  });

  it("rate limits per user and does not save", async () => {
    mockIsRateLimited.mockResolvedValue(true);
    const result = await createDeckAction({ title: "Talk" });
    expect(!result.ok && result.error).toContain("too quickly");
    expect(mockIsRateLimited).toHaveBeenCalledWith(
      `deck-create:${OWNER_ID}`,
      expect.any(Number),
      expect.any(Number)
    );
    expect(mockSaveDeck).not.toHaveBeenCalled();
  });

  it("returns the deck limit message from saveDeck", async () => {
    mockSaveDeck.mockRejectedValue(new UserFacingError(DECK_LIMIT_MESSAGE));
    const result = await createDeckAction({ title: "Talk" });
    expect(result).toEqual({ ok: false, error: DECK_LIMIT_MESSAGE });
  });

  it("still throws unexpected errors instead of returning them", async () => {
    mockSaveDeck.mockRejectedValue(new Error("connection reset"));
    await expect(createDeckAction({ title: "Talk" })).rejects.toThrow(
      "connection reset"
    );
  });
});
