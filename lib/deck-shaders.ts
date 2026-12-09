/**
 * Slide shaders: an animated WebGL background that fills the whole slide,
 * drawn under its content. A deck picks one for every slide, and a slide can
 * pick its own on top, like transitions. Rendered by
 * components/slides/shader-background.tsx.
 *
 * Every shader paints from four colours: `base` (close to the theme's
 * background) and three accents. Palettes stay near the background so slide
 * text, which uses the theme's foreground, keeps its contrast; each shader
 * has one palette for light mode and one for dark.
 */

export interface ShaderPalette {
  accents: readonly [string, string, string];
  base: string;
}

interface ShaderDefinition {
  dark: ShaderPalette;
  /**
   * GLSL ES 1.0 body: sets `vec3 col` from u_time, the colours and the
   * slide position: `uv` zooms with the Scale setting about the centre;
   * `uvx` zooms across only, for shaders anchored to the top or bottom.
   */
  fragment: string;
  /** Extra GLSL functions the body calls, placed before main(). */
  helpers?: string;
  id: Exclude<SlideShaderId, "none">;
  label: string;
  light: ShaderPalette;
}

export type SlideShaderId =
  | "none"
  | "mesh"
  | "aurora"
  | "silk"
  | "waves"
  | "caustics"
  | "contours"
  | "nebula"
  | "sunbeams"
  | "halftone"
  | "mist"
  | "flow"
  | "thermal"
  | "horizon"
  | "pearl"
  | "moire"
  | "prism"
  | "radar"
  | "terminal"
  | "lattice";

export const DEFAULT_SLIDE_SHADER: SlideShaderId = "none";

/**
 * The playground's settings, the same for every shader: how fast it moves,
 * how far it is zoomed, how strongly it shows over the slide, and how far
 * its colours are turned round the colour wheel.
 */
export interface ShaderSettings {
  /** Degrees round the colour wheel; 0 keeps the shader's own colours. */
  hue: number;
  /** 0 hides the shader, 1 shows it fully. */
  opacity: number;
  /** Zoom: above 1 makes the pattern larger. */
  scale: number;
  /** Multiplies the shader's own pace. */
  speed: number;
}

export const DEFAULT_SHADER_SETTINGS: ShaderSettings = {
  hue: 0,
  opacity: 1,
  scale: 1,
  speed: 1,
};

export type ShaderSettingKey = keyof ShaderSettings;

export interface ShaderSettingControl {
  /** The value as the playground shows it, e.g. "1.25×" or "80%". */
  format: (value: number) => string;
  key: ShaderSettingKey;
  label: string;
  max: number;
  min: number;
  step: number;
}

export const SHADER_SETTING_CONTROLS: readonly ShaderSettingControl[] = [
  {
    key: "speed",
    label: "Speed",
    min: 0,
    max: 3,
    step: 0.05,
    format: (value) => `${value.toFixed(2)}×`,
  },
  {
    key: "scale",
    label: "Scale",
    min: 0.5,
    max: 2,
    step: 0.05,
    format: (value) => `${value.toFixed(2)}×`,
  },
  {
    key: "opacity",
    label: "Opacity",
    min: 0,
    max: 1,
    step: 0.01,
    format: (value) => `${Math.round(value * 100)}%`,
  },
  {
    key: "hue",
    label: "Hue",
    min: 0,
    max: 360,
    step: 1,
    format: (value) => `${Math.round(value)}°`,
  },
];

function clampSetting(control: ShaderSettingControl, value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_SHADER_SETTINGS[control.key];
  }
  return Math.min(control.max, Math.max(control.min, value));
}

/** Stored or client input, every setting in range; unknown ones default. */
export function normalizeShaderSettings(value: unknown): ShaderSettings {
  const source =
    typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : {};
  const settings = { ...DEFAULT_SHADER_SETTINGS };
  for (const control of SHADER_SETTING_CONTROLS) {
    settings[control.key] = clampSetting(control, source[control.key]);
  }
  return settings;
}

/** A slide's own settings; anything that isn't an object means none. */
export function normalizeShaderSettingsOverride(
  value: unknown
): ShaderSettings | undefined {
  return typeof value === "object" && value !== null
    ? normalizeShaderSettings(value)
    : undefined;
}

export function isSameShaderSettings(
  a: ShaderSettings | undefined,
  b: ShaderSettings | undefined
): boolean {
  const left = a ?? DEFAULT_SHADER_SETTINGS;
  const right = b ?? DEFAULT_SHADER_SETTINGS;
  return SHADER_SETTING_CONTROLS.every(
    (control) => left[control.key] === right[control.key]
  );
}

/** What a slide shows behind its content: a shader and its settings. */
export interface SlideBackground {
  settings: ShaderSettings;
  shader: SlideShaderId;
}

/**
 * A slide's own shader with its own settings, or else the deck's shader
 * with the deck's settings.
 */
export function resolveSlideBackground(
  slide:
    | { shader?: SlideShaderId; shaderSettings?: ShaderSettings }
    | undefined,
  deckShader: SlideShaderId,
  deckSettings: ShaderSettings
): SlideBackground {
  if (slide?.shader) {
    return {
      shader: slide.shader,
      settings: slide.shaderSettings ?? DEFAULT_SHADER_SETTINGS,
    };
  }
  return { shader: deckShader, settings: deckSettings };
}

export function isDefaultShaderSettings(
  settings: ShaderSettings | undefined
): boolean {
  return isSameShaderSettings(settings, DEFAULT_SHADER_SETTINGS);
}

const DARK_BASE = "#141412";
const LIGHT_BASE = "#f3f3f3";

/** Shared by every shader: uniforms, value noise and fbm. */
export const SHADER_PRELUDE = `
precision highp float;
uniform float u_time;
uniform vec2 u_res;
uniform float u_scale;
uniform vec3 u_base;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;
varying vec2 v_uv;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}
`;

/** Wraps a shader body; a touch of grain keeps soft gradients from banding. */
export function buildFragmentShader(body: string, helpers = ""): string {
  return `${SHADER_PRELUDE}${helpers}
void main() {
  vec3 col = u_base;
  vec2 uv = (v_uv - 0.5) / u_scale + 0.5;
  vec2 uvx = vec2((v_uv.x - 0.5) / u_scale + 0.5, v_uv.y);
${body}
  col += (hash(gl_FragCoord.xy + fract(u_time)) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
`;
}

/** Three soft colour fields drifting over the background. */
const MESH: ShaderDefinition = {
  id: "mesh",
  label: "Mesh Gradient",
  fragment: `
  float t = u_time * 0.08;
  vec2 aspect = vec2(u_res.x / u_res.y, 1.0);
  vec2 p = uv * aspect;
  p += 0.08 * vec2(fbm(p * 2.0 + t), fbm(p * 2.0 - t + 3.0));
  vec2 a = vec2(0.2 + 0.15 * sin(t * 1.3), 0.25 + 0.15 * cos(t * 1.1)) * aspect;
  vec2 b = vec2(0.8 + 0.12 * cos(t * 0.9), 0.3 + 0.18 * sin(t * 1.7)) * aspect;
  vec2 c = vec2(0.5 + 0.2 * sin(t * 0.7 + 2.0), 0.85 + 0.1 * cos(t * 1.2)) * aspect;
  col = mix(col, u_c1, 0.8 * exp(-dot(p - a, p - a) * 3.5));
  col = mix(col, u_c2, 0.8 * exp(-dot(p - b, p - b) * 3.5));
  col = mix(col, u_c3, 0.8 * exp(-dot(p - c, p - c) * 3.5));
`,
  dark: { base: DARK_BASE, accents: ["#3b2a6b", "#5e2647", "#1f4f5c"] },
  light: { base: LIGHT_BASE, accents: ["#ddd6ff", "#ffd9e9", "#cfeff0"] },
};

/** Light curtains rippling across the top of the slide. */
const AURORA: ShaderDefinition = {
  id: "aurora",
  label: "Aurora",
  fragment: `
  float t = u_time * 0.12;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float x = uvx.x * (1.4 + fi * 0.3) + t * (0.6 + fi * 0.2) + fi * 1.7;
    float edge = 0.62 + fi * 0.07 + 0.12 * sin(x * 1.7) + 0.08 * fbm(vec2(x * 0.8, t + fi));
    float curtain = smoothstep(edge - 0.35, edge, uvx.y) * smoothstep(edge + 0.12, edge, uvx.y);
    float rays = 0.55 + 0.45 * fbm(vec2(x * 6.0, uvx.y * 1.5 + t));
    vec3 tint = i == 0 ? u_c1 : (i == 1 ? u_c2 : u_c3);
    col = mix(col, tint, clamp(curtain * rays * 0.75, 0.0, 1.0));
  }
`,
  dark: { base: DARK_BASE, accents: ["#1c6b55", "#24578a", "#5a3088"] },
  light: { base: LIGHT_BASE, accents: ["#bfeedd", "#c9def7", "#e4d3f6"] },
};

/** Slow, folded sheen, like light moving across fabric. */
const SILK: ShaderDefinition = {
  id: "silk",
  label: "Silk",
  fragment: `
  float t = u_time * 0.05;
  vec2 p = uv * vec2(u_res.x / u_res.y, 1.0) * 1.6;
  vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(
    fbm(p + 3.0 * q + vec2(1.7, 9.2) + t * 1.5),
    fbm(p + 3.0 * q + vec2(8.3, 2.8) - t)
  );
  float f = fbm(p + 3.0 * r);
  col = mix(col, u_c1, smoothstep(0.25, 0.85, f) * 0.85);
  col = mix(col, u_c2, smoothstep(0.4, 1.1, length(q)) * 0.7);
  col = mix(col, u_c3, smoothstep(0.35, 0.8, r.x) * 0.6);
`,
  dark: { base: DARK_BASE, accents: ["#3b3768", "#4f3829", "#1f4a5e"] },
  light: { base: LIGHT_BASE, accents: ["#dcd5f5", "#f5e1cb", "#cde5f2"] },
};

/** Layered swells rolling along the bottom of the slide. */
const WAVES: ShaderDefinition = {
  id: "waves",
  label: "Waves",
  fragment: `
  float t = u_time * 0.15;
  for (int i = 0; i < 4; i++) {
    float fi = 3.0 - float(i);
    float crest = 0.18 + fi * 0.09
      + 0.05 * sin(uvx.x * (2.0 + fi * 0.7) + t * (1.0 + fi * 0.3) + fi)
      + 0.03 * sin(uvx.x * 5.0 - t * 1.3 + fi * 2.0);
    float below = smoothstep(crest + 0.006, crest - 0.006, uvx.y);
    vec3 tint = i == 0 ? u_c3 : (i == 1 ? u_c2 : (i == 2 ? u_c1 : u_c2));
    col = mix(col, tint, below * 0.4);
  }
`,
  dark: { base: DARK_BASE, accents: ["#233a5e", "#2d2a5e", "#1d4a52"] },
  light: { base: LIGHT_BASE, accents: ["#cfe0f7", "#ddd5f7", "#cdebe6"] },
};

/**
 * Sunlight through water: a net of light drifting over a deep-water floor,
 * fringing into colour where it moves, as a flat, full-slide pattern. The
 * net is where neighbouring cells of a moving cell pattern meet; drawing it
 * three times, slightly offset, splits red, green and blue for the fringe.
 */
const CAUSTICS: ShaderDefinition = {
  id: "caustics",
  label: "Caustics",
  helpers: `
vec2 cellPoint(vec2 cell, float t) {
  vec2 h = fract(sin(vec2(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)))) * 43758.5453);
  return 0.5 + 0.4 * sin(t + 6.2831 * h);
}

// Distance between the nearest and second-nearest cell points: zero on the
// lines where cells meet.
float cellEdge(vec2 p, float t) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      float d = length(g + cellPoint(i + g, t) - f);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  return d2 - d1;
}

// The light net: a strong warp bends the cell edges into wavy threads, each
// a sharp core in a soft glow, brighter in some stretches than others.
float causticNet(vec2 p, float t) {
  vec2 warp = vec2(fbm(p * 0.8 + t * 0.25), fbm(p * 0.8 - t * 0.25 + 4.0));
  p += 0.55 * (warp - 0.5);
  float near = clamp(1.0 - cellEdge(p, t) * 2.0, 0.0, 1.0);
  float thread = pow(near, 14.0) + 0.3 * pow(near, 4.0);
  return thread * (0.45 + 0.9 * fbm(p * 0.6 - t * 0.2));
}
`,
  fragment: `
  float t = u_time * 0.35;
  vec2 p = uv * vec2(u_res.x / u_res.y, 1.0) * 3.2;
  float fringe = 0.014;
  vec3 light = vec3(
    causticNet(p + vec2(fringe, 0.0), t),
    causticNet(p, t),
    causticNet(p - vec2(fringe, 0.0), t)
  );
  light = light * 0.75 + 0.25 * causticNet(p * 1.9 + vec2(3.1, 7.4), t * 1.3);
  float depth = fbm(p * 0.35 + t * 0.1);
  col = mix(col, u_c1, depth * 0.7);
  col = mix(col, u_c3, smoothstep(0.55, 1.0, v_uv.y) * 0.3);
  col = mix(col, u_c2, clamp(light, 0.0, 1.0) * 0.5);
`,
  // Base, water, caustic light, surface sheen.
  dark: { base: DARK_BASE, accents: ["#0f2e4a", "#4fc3d6", "#1e3a55"] },
  light: { base: LIGHT_BASE, accents: ["#d6ebf5", "#4f9fb8", "#e4f2f9"] },
};

/**
 * A topographic map of a slowly shifting landscape: contour lines that drift
 * and fold, every fifth one stronger, over a soft elevation tint.
 */
const CONTOURS: ShaderDefinition = {
  id: "contours",
  label: "Contours",
  fragment: `
  float t = u_time * 0.06;
  vec2 p = uv * vec2(u_res.x / u_res.y, 1.0) * 1.6;
  float height = noise(p + vec2(t, -t * 0.7)) * 0.65
    + noise(p * 2.1 + vec2(-t * 0.8, t) + 5.0) * 0.35;
  float bands = height * 11.0;
  float edge = min(fract(bands), 1.0 - fract(bands));
  float line = 1.0 - smoothstep(0.0, 0.07, edge);
  float major = step(mod(floor(bands + 0.5), 5.0), 0.5);
  col = mix(col, u_c1, smoothstep(0.25, 0.9, height) * 0.6);
  col = mix(col, u_c2, line * 0.5);
  col = mix(col, u_c3, line * major * 0.45);
`,
  // Base, elevation tint, contour line, every fifth line.
  dark: { base: DARK_BASE, accents: ["#1d2b3a", "#3c6680", "#7fa9c4"] },
  light: { base: LIGHT_BASE, accents: ["#e2eaf0", "#a3bfd0", "#6f95ad"] },
};

/**
 * Deep-space gas: two layers of warped cloud in violet and rose, with sparse
 * stars that twinkle at their own pace.
 */
const NEBULA: ShaderDefinition = {
  id: "nebula",
  label: "Nebula",
  fragment: `
  float t = u_time * 0.03;
  float aspect = u_res.x / u_res.y;
  vec2 p = uv * vec2(aspect, 1.0) * 1.2;
  vec2 q = vec2(fbm(p + t), fbm(p - t + 7.3));
  float gas = fbm(p * 1.5 + 2.0 * q);
  col = mix(col, u_c1, smoothstep(0.25, 0.75, gas) * 0.85);
  col = mix(col, u_c2, smoothstep(0.3, 0.8, q.x * gas * 1.6) * 0.7);
  vec2 sky = v_uv * vec2(aspect, 1.0) * 60.0;
  vec2 cell = floor(sky);
  float seed = hash(cell);
  vec2 spot = (vec2(hash(cell + 1.3), hash(cell + 4.1)) - 0.5) * 0.6;
  float star = step(0.975, seed) * smoothstep(0.16, 0.0, length(fract(sky) - 0.5 - spot));
  float twinkle = 0.6 + 0.4 * sin(u_time * (1.0 + seed * 3.0) + seed * 20.0);
  col = mix(col, u_c3, star * twinkle);
`,
  // Base, violet gas, rose gas, stars.
  dark: { base: DARK_BASE, accents: ["#352665", "#5a2650", "#e8e6ff"] },
  light: { base: LIGHT_BASE, accents: ["#d9cff5", "#f3cde1", "#6a5fa8"] },
};

/**
 * Light shafts falling from above the top-left corner, glowing round their
 * source.
 */
const SUNBEAMS: ShaderDefinition = {
  id: "sunbeams",
  label: "Sunbeams",
  fragment: `
  float t = u_time * 0.08;
  float aspect = u_res.x / u_res.y;
  vec2 d = v_uv - vec2(0.15, 1.15);
  d.x *= aspect;
  float angle = atan(d.y, d.x);
  float shafts = noise(vec2(angle * 9.0 / u_scale, t)) * 0.65
    + noise(vec2(angle * 23.0 / u_scale + 4.0, t * 1.6)) * 0.35;
  float beam = pow(shafts, 2.5);
  float falloff = exp(-length(d) * 0.8);
  col = mix(col, u_c2, falloff * 0.5);
  col = mix(col, u_c1, clamp(beam * falloff * 2.4, 0.0, 0.9));
  col = mix(col, u_c3, clamp(pow(beam, 2.0) * falloff * 0.6, 0.0, 0.5));
`,
  // Base, beam, glow round the source, the beams' brightest cores.
  dark: { base: DARK_BASE, accents: ["#5c4c2a", "#332d20", "#e3d1a0"] },
  light: { base: LIGHT_BASE, accents: ["#f6d9a2", "#faeccf", "#b8883a"] },
};

/**
 * A grid of dots like a halftone print or an LED wall: each dot swells and
 * shrinks with a flowing field, its colour drifting between two inks.
 */
const HALFTONE: ShaderDefinition = {
  id: "halftone",
  label: "Halftone",
  fragment: `
  float t = u_time * 0.1;
  float rows = 28.0;
  vec2 grid = uv * vec2(u_res.x / u_res.y, 1.0) * rows;
  vec2 cell = floor(grid);
  vec2 centre = (cell + 0.5) / rows;
  float field = smoothstep(0.25, 0.7, fbm(centre * 2.2 + vec2(t, t * 0.6)));
  float radius = 0.1 + 0.32 * field;
  float dotMask = smoothstep(radius, radius - 0.06, length(fract(grid) - 0.5));
  vec3 ink = mix(u_c1, u_c2, smoothstep(0.3, 0.9, fbm(centre * 1.3 - t * 0.5)));
  col = mix(col, ink, dotMask * (0.35 + 0.5 * field));
  col = mix(col, u_c3, (1.0 - dotMask) * field * 0.15);
`,
  // Base, first ink, second ink, the paper's tint under busy patches.
  dark: { base: DARK_BASE, accents: ["#2b4d6b", "#5a3a78", "#1c2a36"] },
  light: { base: LIGHT_BASE, accents: ["#b9d2ea", "#d8c6ee", "#e6edf4"] },
};

/**
 * Soft clouds drifting past a light to one side: thick patches catch the
 * light on the edge facing it.
 */
const MIST: ShaderDefinition = {
  id: "mist",
  label: "Mist",
  fragment: `
  float t = u_time * 0.04;
  vec2 p = uv * vec2(u_res.x / u_res.y, 1.0) * 1.3;
  vec2 drift = vec2(t, t * 0.3);
  float density = fbm(p + drift + 0.4 * fbm(p * 0.7 - drift));
  vec2 toLight = normalize(vec2(0.8, 0.6)) * 0.08;
  float shade = density - fbm(p + drift + toLight + 0.4 * fbm((p + toLight) * 0.7 - drift));
  float cloud = smoothstep(0.25, 0.75, density);
  col = mix(col, u_c3, smoothstep(0.9, 0.0, length(v_uv - vec2(0.95, 0.9))) * 0.6);
  col = mix(col, u_c1, cloud * 0.85);
  col = mix(col, u_c2, clamp(shade * 6.0, 0.0, 1.0) * cloud * 0.9);
`,
  // Base, cloud, lit edges, glow of the light in the top-right.
  dark: { base: DARK_BASE, accents: ["#2e333b", "#7a8494", "#3b3f48"] },
  light: { base: LIGHT_BASE, accents: ["#d5dae1", "#ffffff", "#ffffff"] },
};

/**
 * Fine hairlines flowing through a slowly swirling field, like iron filings
 * round a moving magnet.
 */
const FLOW: ShaderDefinition = {
  id: "flow",
  label: "Flow",
  fragment: `
  float t = u_time * 0.05;
  vec2 p = uv * vec2(u_res.x / u_res.y, 1.0) * 1.2;
  vec2 warp = vec2(noise(p * 0.8 + vec2(t, 0.0)), noise(p * 0.8 + vec2(4.2, -t)));
  float field = p.y + 0.8 * noise(p * 0.9 + 1.4 * warp) + 0.2 * noise(p * 2.0 - t);
  float strand = abs(sin(field * 26.0));
  float line = pow(1.0 - strand, 6.0);
  float tint = smoothstep(0.2, 0.9, warp.x);
  col = mix(col, u_c3, tint * 0.25);
  col = mix(col, mix(u_c1, u_c2, tint), line * 0.6);
`,
  // Base, first line colour, second line colour, wash under the lines.
  dark: { base: DARK_BASE, accents: ["#3f7f86", "#7a6bb0", "#18242a"] },
  light: { base: LIGHT_BASE, accents: ["#7fb2b8", "#ab9fd8", "#e6eef0"] },
};

/**
 * Heat bands stepped into flat inks and grained like a risograph print, as
 * if from a thermal camera.
 */
const THERMAL: ShaderDefinition = {
  id: "thermal",
  label: "Thermal",
  fragment: `
  float t = u_time * 0.05;
  vec2 p = uv * vec2(u_res.x / u_res.y, 1.0) * 1.1;
  float heat = fbm(p + vec2(t, -t * 0.5) + 0.6 * fbm(p * 1.7 - t));
  heat += (hash(floor(gl_FragCoord.xy)) - 0.5) * 0.025;
  float level = floor(clamp((heat - 0.2) * 1.6, 0.0, 0.999) * 4.0);
  if (level > 2.5) {
    col = u_c3;
  } else if (level > 1.5) {
    col = u_c2;
  } else if (level > 0.5) {
    col = u_c1;
  }
`,
  // Base (coldest), then cool, warm and hottest inks.
  dark: { base: DARK_BASE, accents: ["#1a1e36", "#3a1d3a", "#552f25"] },
  light: { base: LIGHT_BASE, accents: ["#dfe3f4", "#f2dbe8", "#f8e1cf"] },
};

/**
 * A floor grid running away to a glowing horizon, gliding towards the
 * viewer.
 */
const HORIZON: ShaderDefinition = {
  id: "horizon",
  label: "Horizon",
  fragment: `
  float horizon = 0.42;
  float below = horizon - v_uv.y;
  float glow = exp(-abs(below) * 9.0);
  col = mix(col, u_c2, glow * 0.6);
  if (below > 0.0) {
    float depth = 0.5 / below;
    vec2 floorUv = vec2((uvx.x - 0.5) * (u_res.x / u_res.y) * depth, depth + u_time * 0.4);
    vec2 cell = abs(fract(floorUv * 1.5 / u_scale) - 0.5);
    float width = 0.03 * depth * 0.5;
    float lines = max(
      1.0 - smoothstep(0.0, width * 0.6, cell.x),
      1.0 - smoothstep(0.0, width, cell.y)
    );
    float fade = smoothstep(0.0, 0.3, below);
    col = mix(col, u_c1, lines * fade * 0.55);
  }
  col = mix(col, u_c3, smoothstep(0.012, 0.0, abs(below)) * 0.8);
`,
  // Base, grid lines, glow round the horizon, the horizon line.
  dark: { base: DARK_BASE, accents: ["#3a4a78", "#2a2440", "#8b7fd0"] },
  light: { base: LIGHT_BASE, accents: ["#b4c0e4", "#ece6f8", "#8f86c6"] },
};

/**
 * Mother-of-pearl: layered bands that shift slowly through three soft
 * tints.
 */
const PEARL: ShaderDefinition = {
  id: "pearl",
  label: "Pearl",
  fragment: `
  float t = u_time * 0.04;
  vec2 p = uv * vec2(u_res.x / u_res.y, 1.0) * 1.4;
  float layers = fbm(p + vec2(t, t * 0.6) + 0.8 * fbm(p * 1.3 - t)) * 3.0 + t;
  float phase = fract(layers);
  vec3 tint = mix(u_c1, u_c2, smoothstep(0.0, 0.5, phase));
  tint = mix(tint, u_c3, smoothstep(0.5, 1.0, phase));
  tint = mix(tint, u_c1, smoothstep(0.9, 1.0, phase));
  float sheen = 0.5 + 0.5 * sin(layers * 6.2832 * 2.0);
  col = mix(col, tint, 0.7 + 0.3 * sheen);
`,
  // Base, then the three tints the nacre cycles through.
  dark: { base: DARK_BASE, accents: ["#24394a", "#46304e", "#2a4a3e"] },
  light: { base: LIGHT_BASE, accents: ["#d6e6f4", "#efd8ee", "#d6f0e4"] },
};

/**
 * Two sets of fine rings round drifting centres; where they overlap, slow
 * moiré patterns appear.
 */
const MOIRE: ShaderDefinition = {
  id: "moire",
  label: "Moiré",
  fragment: `
  float t = u_time * 0.05;
  vec2 p = (uv - 0.5) * vec2(u_res.x / u_res.y, 1.0);
  vec2 a = vec2(sin(t) * 0.35 - 0.3, cos(t * 0.8) * 0.2);
  vec2 b = vec2(cos(t * 0.7) * 0.35 + 0.3, sin(t * 0.9) * 0.2);
  float ringsA = pow(0.5 + 0.5 * sin(length(p - a) * 110.0), 12.0);
  float ringsB = pow(0.5 + 0.5 * sin(length(p - b) * 110.0), 12.0);
  col = mix(col, u_c3, 0.5);
  col = mix(col, u_c1, (ringsA + ringsB) * 0.18);
  col = mix(col, u_c2, ringsA * ringsB * 0.55);
`,
  // Base, ring lines, where rings cross, wash under them.
  dark: { base: DARK_BASE, accents: ["#3a3f4c", "#8a80d4", "#1a1c22"] },
  light: { base: LIGHT_BASE, accents: ["#c6cad4", "#958bd6", "#eceef3"] },
};

/**
 * Soft bands of light split into coloured fringes, as through cut glass.
 */
const PRISM: ShaderDefinition = {
  id: "prism",
  label: "Prism",
  fragment: `
  float t = u_time * 0.05;
  vec2 p = uv * vec2(u_res.x / u_res.y, 1.0);
  float f = (p.x + p.y * 0.6) * 1.6 + fbm(p * 0.8 + vec2(t, -t * 0.6)) * 1.1 - t;
  float band0 = smoothstep(0.9, 1.0, sin(f * 6.0));
  float band1 = smoothstep(0.9, 1.0, sin(f * 6.0 - 0.28));
  float band2 = smoothstep(0.9, 1.0, sin(f * 6.0 - 0.56));
  col = mix(col, u_c1, band0 * 0.65);
  col = mix(col, u_c2, band1 * 0.65);
  col = mix(col, u_c3, band2 * 0.65);
`,
  // Base, then the three fringes each band splits into.
  dark: { base: DARK_BASE, accents: ["#6a3464", "#33667a", "#5a5434"] },
  light: { base: LIGHT_BASE, accents: ["#f0cde5", "#c9e8f0", "#f2eac6"] },
};

/**
 * A weather-radar screen: pixel mosaics of passing fronts, lit by a rotating
 * sweep over faint range rings.
 */
const RADAR: ShaderDefinition = {
  id: "radar",
  label: "Radar",
  fragment: `
  float aspect = u_res.x / u_res.y;
  vec2 pixel = floor(uv * vec2(aspect, 1.0) * 48.0) / 48.0;
  float rain = fbm(pixel * 3.4 + vec2(u_time * 0.03, u_time * 0.01));
  vec2 d = (v_uv - 0.5) * vec2(aspect, 1.0);
  float sweep = fract(atan(d.y, d.x) / 6.2832 - u_time * 0.06);
  float lit = 0.35 + 0.65 * pow(sweep, 3.0);
  vec3 echo = u_c1;
  if (rain > 0.68) {
    echo = u_c3;
  } else if (rain > 0.6) {
    echo = u_c2;
  }
  col = mix(col, echo, step(0.52, rain) * lit * 0.6);
  float ring = abs(fract(length(d) * 4.0) - 0.5);
  col = mix(col, u_c1, (1.0 - smoothstep(0.0, 0.012, ring)) * 0.35);
`,
  // Base, then light, heavier and heaviest echoes.
  dark: { base: DARK_BASE, accents: ["#1f4a3a", "#56652a", "#6b3a2a"] },
  light: { base: LIGHT_BASE, accents: ["#cfe8d9", "#ebe9c2", "#f2d2c8"] },
};

/**
 * A grid of tiny pixel glyphs in CRT green that slowly change, brighter where
 * a field passes, over faint scanlines.
 */
const TERMINAL: ShaderDefinition = {
  id: "terminal",
  label: "Terminal",
  fragment: `
  float rows = 20.0;
  vec2 grid = vec2(uv.x * (u_res.x / u_res.y) * rows / 0.6, uv.y * rows);
  vec2 cell = floor(grid);
  vec2 g = (fract(grid) - vec2(0.15, 0.12)) / vec2(0.7, 0.76);
  float inside = step(0.0, g.x) * step(g.x, 1.0) * step(0.0, g.y) * step(g.y, 1.0);
  vec2 sub = floor(clamp(g, 0.0, 0.999) * vec2(3.0, 5.0));
  float glyph = floor(u_time * 0.4 + hash(cell) * 10.0);
  float on = step(0.5, hash(sub + cell * 7.31 + glyph * 1.73)) * inside;
  float field = smoothstep(0.25, 0.75, fbm(cell * 0.09 + vec2(0.0, -u_time * 0.04)));
  col = mix(col, u_c1, on * field * 0.55);
  col = mix(col, u_c2, on * smoothstep(0.8, 1.0, field) * 0.6);
  col = mix(col, u_c3, step(0.5, fract(gl_FragCoord.y * 0.5)) * 0.35);
`,
  // Base, glyphs, the brightest glyphs, scanlines.
  dark: { base: DARK_BASE, accents: ["#1f5a34", "#5fd38a", "#101310"] },
  light: { base: LIGHT_BASE, accents: ["#b4dbc2", "#4fa874", "#e9ede9"] },
};

/**
 * A gently warped grid of light, its knots pulsing as a field passes.
 */
const LATTICE: ShaderDefinition = {
  id: "lattice",
  label: "Lattice",
  fragment: `
  float t = u_time * 0.06;
  vec2 p = uv * vec2(u_res.x / u_res.y, 1.0) * 7.0;
  p += 0.4 * vec2(noise(p * 0.35 + t), noise(p * 0.35 - t + 3.1));
  vec2 cell = abs(fract(p) - 0.5);
  float edge = 0.5 - max(cell.x, cell.y);
  float line = 1.0 - smoothstep(0.0, 0.03, edge);
  float knot = smoothstep(0.14, 0.0, length(0.5 - cell));
  float pulse = smoothstep(0.3, 0.8, fbm(floor(p + 0.5) * 0.3 + t));
  col = mix(col, u_c3, (1.0 - smoothstep(0.0, 0.2, edge)) * 0.25);
  col = mix(col, u_c1, line * (0.25 + 0.35 * pulse));
  col = mix(col, u_c2, knot * pulse * 0.8);
`,
  // Base, grid lines, glowing knots, glow round the lines.
  dark: { base: DARK_BASE, accents: ["#2f5a8a", "#9cc4ff", "#18233a"] },
  light: { base: LIGHT_BASE, accents: ["#a3bcdb", "#5a86c0", "#e1e8f2"] },
};

export const SLIDE_SHADERS: readonly ShaderDefinition[] = [
  MESH,
  AURORA,
  SILK,
  WAVES,
  CAUSTICS,
  CONTOURS,
  NEBULA,
  SUNBEAMS,
  HALFTONE,
  MIST,
  FLOW,
  THERMAL,
  HORIZON,
  PEARL,
  MOIRE,
  PRISM,
  RADAR,
  TERMINAL,
  LATTICE,
];

/** Every choice the picker offers, None first. */
export const SLIDE_SHADER_OPTIONS: readonly {
  id: SlideShaderId;
  label: string;
}[] = [
  { id: "none", label: "None" },
  ...SLIDE_SHADERS.map(({ id, label }) => ({ id, label })),
];

const SHADER_IDS = new Set<string>(
  SLIDE_SHADER_OPTIONS.map((option) => option.id)
);

export function isSlideShaderId(value: unknown): value is SlideShaderId {
  return typeof value === "string" && SHADER_IDS.has(value);
}

/** Stored or client input; anything unknown falls back to the default. */
export function normalizeSlideShader(value: unknown): SlideShaderId {
  return isSlideShaderId(value) ? value : DEFAULT_SLIDE_SHADER;
}

/** A slide's own shader; anything unknown means it follows the deck. */
export function normalizeSlideShaderOverride(
  value: unknown
): SlideShaderId | undefined {
  return isSlideShaderId(value) ? value : undefined;
}

export function getSlideShader(id: SlideShaderId): ShaderDefinition | null {
  return SLIDE_SHADERS.find((shader) => shader.id === id) ?? null;
}

export function getSlideShaderLabel(id: SlideShaderId): string {
  return (
    SLIDE_SHADER_OPTIONS.find((option) => option.id === id)?.label ?? "None"
  );
}
