import { describe, expect, it, vi } from "vitest";

vi.mock("./redis", () => ({
  redis: {
    get: vi.fn().mockRejectedValue(new Error("getaddrinfo ENOTFOUND")),
    set: vi.fn().mockRejectedValue(new Error("getaddrinfo ENOTFOUND")),
  },
}));

const { redisRateLimitStorage } = await import("./auth-guards");

describe("redisRateLimitStorage when Redis is unreachable", () => {
  it("get returns null instead of throwing", async () => {
    await expect(redisRateLimitStorage.get("ip:/sign-in")).resolves.toBeNull();
  });

  it("set resolves instead of throwing", async () => {
    await expect(
      redisRateLimitStorage.set("ip:/sign-in", {
        key: "ip:/sign-in",
        count: 1,
        lastRequest: Date.now(),
      })
    ).resolves.toBeUndefined();
  });
});
