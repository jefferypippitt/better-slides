import { describe, expect, it } from "vitest";

import { getNameError } from "./name-validation";

describe("getNameError", () => {
  it.each([
    "jeffery pippitt",
    "Alessandro Leone",
    "José Álvarez-Núñez",
    "O'Brien",
    "李小龙",
    "Jean-Luc St. Pierre",
  ])("accepts real name %s", (name) => {
    expect(getNameError(name)).toBeUndefined();
  });

  it.each([
    "🔥15k TL bonus + 200 FS seni bekliyor! Oyna! https://bit.ly/4ARSywt 🔥",
    "🔥Tek tıkla 15.000 TL bonusu kapip kac! https://t.ly/sd8Kk 🔥",
    "Free money at bit.ly/abc",
    "visit www.example",
    "spam.com winner",
    "Bob​Smith",
    "A",
    "x".repeat(51),
  ])("rejects spam/invalid name %s", (name) => {
    expect(getNameError(name)).toBeDefined();
  });

  it("rejects non-strings", () => {
    expect(getNameError(undefined)).toBeDefined();
    expect(getNameError(42)).toBeDefined();
  });
});
