"use client";

import { useTheme } from "next-themes";
import { type CSSProperties, useEffect, useRef } from "react";
import {
  buildFragmentShader,
  DEFAULT_SHADER_SETTINGS,
  getSlideShader,
  type ShaderPalette,
  type ShaderSettings,
  type SlideShaderId,
} from "@/lib/deck-shaders";

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

/** One triangle that covers the whole canvas. */
const FULLSCREEN_TRIANGLE = new Float32Array([-1, -1, 3, -1, -1, 3]);
/** Soft gradients gain nothing from full retina resolution. */
const MAX_PIXEL_RATIO = 1.5;
const HEX_PAIR = /[0-9a-f]{2}/gi;

function hexToRgb(hex: string): [number, number, number] {
  const [r = 0, g = 0, b = 0] = (hex.match(HEX_PAIR) ?? []).map(
    (pair) => Number.parseInt(pair, 16) / 255
  );
  return [r, g, b];
}

/**
 * What shows before the first frame, and instead of the animation where
 * WebGL is unavailable: the same colours as soft CSS gradients.
 */
function getFallbackStyle(palette: ShaderPalette): CSSProperties {
  const [c1, c2, c3] = palette.accents;
  return {
    backgroundColor: palette.base,
    backgroundImage: [
      `radial-gradient(at 20% 75%, ${c1} 0, transparent 55%)`,
      `radial-gradient(at 80% 70%, ${c2} 0, transparent 55%)`,
      `radial-gradient(at 50% 15%, ${c3} 0, transparent 55%)`,
    ].join(","),
  };
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(
  gl: WebGLRenderingContext,
  fragmentSource: string
): WebGLProgram | null {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  if (!(vertex && fragment)) {
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

/**
 * Turns a colour round the colour wheel by `degrees`, keeping its brightness
 * (a rotation in YIQ space), so the Hue setting never costs text contrast.
 */
function rotateHue(
  [r, g, b]: [number, number, number],
  degrees: number
): [number, number, number] {
  if (degrees === 0) {
    return [r, g, b];
  }
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const i = 0.596 * r - 0.274 * g - 0.322 * b;
  const q = 0.211 * r - 0.523 * g + 0.312 * b;
  const angle = (degrees * Math.PI) / 180;
  const i2 = i * Math.cos(angle) - q * Math.sin(angle);
  const q2 = i * Math.sin(angle) + q * Math.cos(angle);
  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  return [
    clamp(y + 0.956 * i2 + 0.621 * q2),
    clamp(y - 0.272 * i2 - 0.647 * q2),
    clamp(y - 1.106 * i2 + 1.703 * q2),
  ];
}

/** The palette with the Hue setting applied, as hex for the CSS fallback. */
function toHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b]
    .map((channel) =>
      Math.round(channel * 255)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
}

function rotatePalette(palette: ShaderPalette, hue: number): ShaderPalette {
  const [c1, c2, c3] = palette.accents.map((accent) =>
    toHex(rotateHue(hexToRgb(accent), hue))
  );
  return { base: palette.base, accents: [c1, c2, c3] };
}

/** Longest step one frame may take, so a paused shader doesn't leap ahead. */
const MAX_FRAME_SECONDS = 0.1;

interface ShaderRenderer {
  /** Frees the GL objects; false once the context is lost. */
  dispose: () => void;
  /** Draws a frame at the settings in `settingsRef`. */
  draw: (now: number) => void;
  isLost: () => boolean;
}

/**
 * Compiles the shader and returns a renderer for it, or null without WebGL.
 * Settings are read every frame, so moving a playground slider never
 * rebuilds anything. Time advances by each frame's length times Speed, so a
 * speed change is smooth; it starts from the page clock, so slides that
 * share a shader and speed carry on without a jump.
 */
function createShaderRenderer(
  canvas: HTMLCanvasElement,
  fragmentSource: string,
  palette: ShaderPalette,
  settingsRef: { current: ShaderSettings }
): ShaderRenderer | null {
  const context = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: "low-power",
    premultipliedAlpha: false,
    stencil: false,
  });
  if (!context) {
    return null;
  }
  const gl: WebGLRenderingContext = context;
  const program = createProgram(gl, fragmentSource);
  if (!program) {
    return null;
  }

  // biome-ignore lint/correctness/useHookAtTopLevel: WebGL's useProgram, not a React hook.
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, FULLSCREEN_TRIANGLE, gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "a_pos");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const timeLocation = gl.getUniformLocation(program, "u_time");
  const resolutionLocation = gl.getUniformLocation(program, "u_res");
  const scaleLocation = gl.getUniformLocation(program, "u_scale");
  const accentLocations = [1, 2, 3].map((index) =>
    gl.getUniformLocation(program, `u_c${index}`)
  );
  gl.uniform3fv(
    gl.getUniformLocation(program, "u_base"),
    hexToRgb(palette.base)
  );

  let lost = false;
  let appliedHue: number | null = null;
  let lastNow = performance.now();
  let shaderTime = (lastNow / 1000) * settingsRef.current.speed;

  function applyHue(hue: number) {
    if (hue === appliedHue) {
      return;
    }
    appliedHue = hue;
    palette.accents.forEach((accent, index) => {
      gl.uniform3fv(
        accentLocations[index] ?? null,
        rotateHue(hexToRgb(accent), hue)
      );
    });
  }

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  }

  function draw(now: number) {
    if (lost) {
      return;
    }
    const { hue, scale, speed } = settingsRef.current;
    const elapsed = Math.min(
      Math.max(now - lastNow, 0) / 1000,
      MAX_FRAME_SECONDS
    );
    lastNow = now;
    shaderTime += elapsed * speed;
    resize();
    applyHue(hue);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(timeLocation, shaderTime);
    gl.uniform1f(scaleLocation, scale);
    gl.uniform2f(resolutionLocation, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!canvas.dataset.ready) {
      canvas.dataset.ready = "true";
    }
  }

  const handleLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    delete canvas.dataset.ready;
  };
  canvas.addEventListener("webglcontextlost", handleLost);

  return {
    draw,
    isLost: () => lost,
    dispose: () => {
      canvas.removeEventListener("webglcontextlost", handleLost);
      delete canvas.dataset.ready;
      if (!lost) {
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
      }
    },
  };
}

interface ShaderBackgroundProps {
  className?: string;
  /** Playground settings; leave out for the shader as designed. */
  settings?: ShaderSettings;
  shader: SlideShaderId;
}

/**
 * A slide's animated background: one WebGL canvas filling its parent, under
 * the slide's content and never taking clicks. It pauses while off screen or
 * in a hidden tab, and with reduced motion it draws one still frame (redrawn
 * when a setting changes).
 */
export function ShaderBackground({
  className,
  settings = DEFAULT_SHADER_SETTINGS,
  shader,
}: ShaderBackgroundProps) {
  const definition = getSlideShader(shader);
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme !== "light";
  let palette: ShaderPalette | null = null;
  if (definition) {
    palette = dark ? definition.dark : definition.light;
  }
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const settingsRef = useRef(settings);
  const rendererRef = useRef<ShaderRenderer | null>(null);

  // Read by the running animation every frame; a still frame is redrawn.
  useEffect(() => {
    settingsRef.current = settings;
    rendererRef.current?.draw(performance.now());
  }, [settings]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!(canvas && definition && palette)) {
      return;
    }
    const renderer = createShaderRenderer(
      canvas,
      buildFragmentShader(definition.fragment, definition.helpers),
      palette,
      settingsRef
    );
    if (!renderer) {
      // No WebGL: the CSS gradient underneath stays as the background.
      return;
    }
    rendererRef.current = renderer;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    let frame = 0;
    let onScreen = true;

    function loop(now: number) {
      renderer?.draw(now);
      if (!renderer?.isLost()) {
        frame = requestAnimationFrame(loop);
      }
    }

    function start() {
      cancelAnimationFrame(frame);
      if (reduceMotion) {
        renderer?.draw(performance.now());
        return;
      }
      if (onScreen && document.visibilityState === "visible") {
        frame = requestAnimationFrame(loop);
      }
    }

    const intersection = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true;
      start();
    });
    intersection.observe(canvas);
    // A still frame has to be redrawn at the new size.
    const resizeObserver = new ResizeObserver(() => {
      if (reduceMotion) {
        renderer.draw(performance.now());
      }
    });
    resizeObserver.observe(canvas);
    document.addEventListener("visibilitychange", start);
    start();

    return () => {
      cancelAnimationFrame(frame);
      intersection.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", start);
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [definition, palette]);

  if (!(definition && palette)) {
    return null;
  }

  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className ?? ""}`}
      style={{
        ...getFallbackStyle(rotatePalette(palette, settings.hue)),
        opacity: settings.opacity,
      }}
    >
      {/* Fades in over the CSS gradient once the first frame is drawn. */}
      <canvas
        className="h-full w-full opacity-0 transition-opacity duration-500 data-ready:opacity-100"
        ref={canvasRef}
      />
    </div>
  );
}
