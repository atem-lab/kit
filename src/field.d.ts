/** The glyphs the backdrop prints, lightest to heaviest. */
export const RAMP: string;
/** The field's colour ribbon: cyan → blue → magenta (held) → yellow → cyan (sRGB hex). */
export const STOPS: readonly string[];
export type Theme = 'dark' | 'light';
/** The two themes every backdrop has: the page under it, how heavy the field's ink is, and the ASCII glyphs' weight. */
export const THEMES: Record<Theme, { background: string; ink: number; weight: number }>;
/** GLSL ES 1.0 defining `vec4 flow(vec2 p)` (at uTime) and `vec4 fieldFlow(vec2 p, float time)`; needs uniforms uTime, uStops[FIELD_STOPS], uTint, uTintMix declared before it; optional #defines: FIELD_DENSITY (1), FIELD_STOPS (6), FIELD_STOP_COUNT (all of them), FIELD_INK_ONLY (only the ink is read: where there is none, rgb is 0 and the colour isn't worked out). Its own names start with field / FIELD_. */
export const FIELD_GLSL: string;
/** A full-screen quad's vertex shader (attribute aPos, varying vUv, uniform uUvScale). */
export const QUAD_VS: string;
export const STOPS_LINEAR: Float32Array;
/** The most stops the backdrop's shader takes. */
export const MAX_STOPS: number;
/** Every RESTART seconds (6 h) the field starts again, passing over in FADE seconds (30). */
export const RESTART: number;
export const FADE: number;
/** A clock in seconds as the field takes it: draw fieldFlow at `time`, mixed with `prev` by `fade` (0: `time` alone). Before RESTART, `time` is `t`. */
export function fieldClock(t: number): { time: number; prev: number; fade: number };
/** Any colours as the shader's stops: a loop through every one and back to the first, in linear light (count: length / 3; more than MAX_STOPS - 1 colours are sampled at MAX_STOPS steps). */
export function stopsFrom(colors?: readonly string[]): Float32Array;
export function lin(v: number): number;
/** Any CSS colour (hex, names, rgb(), hsl(), oklch(), lab(), color(), …) in linear light, clipped to sRGB; null (with a warning) when it is not a colour. */
export function hexLin(color: string): [number, number, number] | null;
export function toSrgb(v: number): number;
export function program(gl: WebGLRenderingContext, fs: string, vs?: string): { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
/** A full-screen quad in attribute 0; returns its buffer. */
export function quad(gl: WebGLRenderingContext): WebGLBuffer | null;
/** GLSL ES 1.0 defining `vec3 display(vec3)` (the light theme's 2.2 curve), `vec3 toSrgb(vec3)` (linear light to sRGB) and `vec3 printed(vec3 colour, float cover, vec3 paper, float saturation)` (a colour printed on paper as ink, `cover` 0..1). */
export const PRINT_GLSL: string;
type Options = Record<string, unknown>;
/** The parts the ASCII backdrop and obsidian are built of, so they behave alike; not needed to use either. */
export const life: {
  /** The canvas's WebGL context for a backdrop: one a backdrop let go of is asked back; call `restored()` on webglcontextrestored and `release()` at stop() (a canvas out of the page lets go of its context, one in it once it leaves). */
  claim(canvas: HTMLCanvasElement, attributes?: WebGLContextAttributes): { gl: WebGLRenderingContext | null; alpha: boolean; restored(): void; release(): void };
  /** The page under a backdrop: paint(background, theme) sets it on the canvas (only one a backdrop set is kept up to date) and gives it back in linear light. */
  ground(canvas: HTMLCanvasElement, transparent?: boolean): (background: string | undefined, theme: { background: string }) => [number, number, number];
  /** The tint and the dim, eased by time (~160 ms). */
  easing(): {
    tint: { rgb: number[]; to: number[]; mix: number; target: number };
    dim: { value: number; target: number };
    step(at: number): boolean;
    tintTo(color: string | null, amount?: number): void;
    dimTo(value: number): number | null;
    dimAt(value: number): void;
    dimIs(value: number): boolean;
  };
  /** Keeping up on a slow machine: half the canvas px, then at most 12 draws a second. */
  pacer(): { readonly fine: number; readonly quality: number; measure(dt: number, options: { adapt?: boolean; paused?: boolean }): boolean; may(at: number): boolean; drawn(at: number, onGpu: boolean): void };
  /** The canvas sized to its CSS box at 1–2 canvas px per CSS px, times `fine`. */
  sizeCanvas(canvas: HTMLCanvasElement, fine: number): { dpr: number; w: number; h: number; changed: boolean };
  num(v: unknown, min: number, fallback: number): number;
  same(a: unknown, b: unknown): boolean;
  defaulted<T extends Options>(next: T, defaults: Options): T;
  hook(f: (...args: any[]) => void, ...args: unknown[]): void;
};
