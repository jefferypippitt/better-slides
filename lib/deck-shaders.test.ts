import { describe, expect, it } from "vitest";
import {
  DEFAULT_SHADER_SETTINGS,
  isDefaultShaderSettings,
  normalizeShaderSettings,
  normalizeShaderSettingsOverride,
  resolveSlideBackground,
} from "./deck-shaders";

describe("shader settings", () => {
  it("fills anything missing or invalid with the defaults", () => {
    expect(normalizeShaderSettings(undefined)).toEqual(DEFAULT_SHADER_SETTINGS);
    expect(normalizeShaderSettings({ speed: "fast", hue: Number.NaN })).toEqual(
      DEFAULT_SHADER_SETTINGS
    );
  });

  it("keeps every setting in its slider's range", () => {
    expect(
      normalizeShaderSettings({ speed: 99, scale: 0, opacity: -1, hue: 720 })
    ).toEqual({ speed: 3, scale: 0.5, opacity: 0, hue: 360 });
  });

  it("treats a missing slide override as none", () => {
    expect(normalizeShaderSettingsOverride(null)).toBeUndefined();
    expect(normalizeShaderSettingsOverride({ speed: 2 })).toEqual({
      ...DEFAULT_SHADER_SETTINGS,
      speed: 2,
    });
  });

  it("knows when settings are the shader as designed", () => {
    expect(isDefaultShaderSettings(undefined)).toBe(true);
    expect(
      isDefaultShaderSettings({ ...DEFAULT_SHADER_SETTINGS, opacity: 0.5 })
    ).toBe(false);
  });
});

describe("a slide's background", () => {
  const deckSettings = { ...DEFAULT_SHADER_SETTINGS, speed: 2 };

  it("follows the deck when the slide has no shader of its own", () => {
    expect(resolveSlideBackground({}, "mesh", deckSettings)).toEqual({
      shader: "mesh",
      settings: deckSettings,
    });
  });

  it("uses the slide's own shader with its own settings, not the deck's", () => {
    expect(
      resolveSlideBackground({ shader: "aurora" }, "mesh", deckSettings)
    ).toEqual({ shader: "aurora", settings: DEFAULT_SHADER_SETTINGS });
  });
});
