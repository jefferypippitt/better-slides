import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockCount, mockInsertReturning, mockDeleteWhere } = vi.hoisted(() => ({
  mockCount: vi.fn(),
  mockInsertReturning: vi.fn(),
  mockDeleteWhere: vi.fn(),
}));

vi.mock("./db", () => ({
  db: {
    $count: mockCount,
    insert: () => ({ values: () => ({ returning: mockInsertReturning }) }),
    delete: () => ({ where: mockDeleteWhere }),
  },
}));

import { UserFacingError } from "./action-result";
import { DECK_LIMIT_MESSAGE, MAX_DECKS_PER_USER } from "./deck-limits";
import { saveDeck } from "./decks";

const USER_ID = "user-1";
const NEW_DECK = { userId: USER_ID, title: "Talk", mdx: "", slides: [] };

beforeEach(() => {
  vi.clearAllMocks();
  mockInsertReturning.mockResolvedValue([
    {
      id: "deck-new",
      userId: USER_ID,
      title: "Talk",
      mdx: "",
      canvasLayout: [],
      typography: null,
      transition: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);
});

describe("saveDeck deck cap", () => {
  it("creates a deck under the limit", async () => {
    mockCount.mockResolvedValueOnce(3).mockResolvedValueOnce(4);
    const deck = await saveDeck(NEW_DECK);
    expect(deck.id).toBe("deck-new");
    expect(mockDeleteWhere).not.toHaveBeenCalled();
  });

  it("rejects at the limit before inserting", async () => {
    mockCount.mockResolvedValueOnce(MAX_DECKS_PER_USER);
    await expect(saveDeck(NEW_DECK)).rejects.toThrow(DECK_LIMIT_MESSAGE);
    expect(mockInsertReturning).not.toHaveBeenCalled();
  });

  it("removes its own deck when a racing create pushed the account over", async () => {
    mockCount
      .mockResolvedValueOnce(MAX_DECKS_PER_USER - 1)
      .mockResolvedValueOnce(MAX_DECKS_PER_USER + 1);
    await expect(saveDeck(NEW_DECK)).rejects.toBeInstanceOf(UserFacingError);
    expect(mockDeleteWhere).toHaveBeenCalledTimes(1);
  });

  it("keeps the deck that lands exactly on the limit", async () => {
    mockCount
      .mockResolvedValueOnce(MAX_DECKS_PER_USER - 1)
      .mockResolvedValueOnce(MAX_DECKS_PER_USER);
    await expect(saveDeck(NEW_DECK)).resolves.toMatchObject({
      id: "deck-new",
    });
    expect(mockDeleteWhere).not.toHaveBeenCalled();
  });
});
