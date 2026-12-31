/** The glyphs the backdrop prints, lightest to heaviest. */
export const RAMP: string;
/** The field's colour ribbon: cyan → blue → magenta (held) → yellow → cyan (sRGB hex). */
export const STOPS: readonly string[];
export type Theme = 'dark' | 'light';
/** The two themes every backdrop has: the page under it, how heavy the field's ink is, and the ASCII glyphs' weight. */
export const THEMES: Record<Theme, { background: string; ink: number; weight: number }>;
/** GLSL ES 1.0 defining `vec4 flow(vec2 p)` (at uTime) and `vec4 fieldFlow(vec2 p, float time)`; needs uniforms uTime, uStops[FIELD_STOPS], uTint, uTintMix declared before it; optional #defines: FIELD_DENSITY (1), FIELD_STOPS (6), FIELD_STOP_COUNT (all of them), FIELD_INK_ONLY (only the ink is read: where there is none, rgb is 0 and the colour isn't worked out). Its own names start with field / FIELD_. */
export const FIELD_GLSL: string;
/** The head of a shader drawing the field on a full-screen quad: the field's uniforms (uTime, uTimePrev, uFade, uAspect, uStops[MAX_STOPS], uStopCount, uTint, uTintMix, uDensity, uScale, uInk), FIELD_GLSL, and `vec4 fieldAt(vec2 uv)` (the field at a place of the screen, passing over a restart). #define FIELD_INK_ONLY before it for a shader that reads only the ink. */
export const FIELD_HEAD: string;
/** Sets FIELD_HEAD's uniforms on the program in use: the field at t seconds on a canvas w × h. */
export function fieldUniforms(gl: WebGLRenderingContext, u: Record<string, WebGLUniformLocation | null>, field: { t: number; w: number; h: number; stops: Float32Array; tint: { rgb: number[]; mix: number }; density: number; scale: number; ink: number }): void;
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
/** Several programs, all or none: one that fails throws, and those made before it are freed. */

/** A texture clamped at its edges, blended (smooth, the default) or not; left bound. */
export function texture(gl: WebGLRenderingContext, smooth?: boolean): WebGLTexture | null;
/** Makes the texture w × h (its content gone) and attaches it to the framebuffer, to draw into. */
export function target(gl: WebGLRenderingContext, texture: WebGLTexture | null, fbo: WebGLFramebuffer | null, w: number, h: number): void;
/** A full-screen quad in attribute 0; returns its buffer. */
export function quad(gl: WebGLRenderingContext): WebGLBuffer | null;
/** GLSL ES 1.0 defining `vec3 display(vec3)` (the light theme's 2.2 curve), `vec3 toSrgb(vec3)` (linear light to sRGB) and `vec3 printed(vec3 colour, float cover, vec3 paper, float saturation)` (a colour printed on paper as ink, `cover` 0..1). */
export const PRINT_GLSL: string;
type Options = Record<string, unknown>;
/** The parts the ASCII backdrop and obsidian are built of, so they behave alike; not needed to use either. */
export const engine: {
  /** The canvas's WebGL context for a backdrop: one a backdrop let go of is asked back; call `restored()` on webglcontextrestored and `release()` at stop() (a canvas out of the page lets go of its context, one in it once it leaves). */
  takeContext(canvas: HTMLCanvasElement, attributes?: WebGLContextAttributes): { gl: WebGLRenderingContext | null; alpha: boolean; restored(): void; release(): void };
  /** The page under a backdrop: paint(background, theme) sets it on the canvas (only one a backdrop set is kept up to date) and gives it back in linear light. */
  canvasBackground(canvas: HTMLCanvasElement, transparent?: boolean): (background: string | undefined, theme: { background: string }) => [number, number, number];
  /** The tint and the dim, eased by time (~160 ms). */
  easing(): {
    tint: { rgb: number[]; to: number[]; mix: number; target: number };
    dim: { value: number; target: number };
    step(at: number): boolean;
    tintTo(color: string | null, amount?: number): void;
    dimTo(value: number): number | null;
    dimAt(value: number): void;
    dimIs(value: number): boolean;
    /** Whether the tint or the dim is still on its way. */
    readonly moving: boolean;
    /** The next step counts from `at` (ms), as after a rest. */
    from(at: number): void;
  };
  /** Keeping up on a slow machine: half the canvas px, then at most 12 draws a second; full detail is tried again after ten smooth seconds, later each time it proves too much. */
  slowMachine(gl: WebGLRenderingContext | null): { readonly fine: number; readonly quality: number; measure(dt: number, options: { adapt?: boolean; paused?: boolean }): boolean; may(at: number): boolean; drawn(at: number, onGpu: boolean): void; rested(): void };
  /** The canvas sized to its CSS box at 1–2 canvas px per CSS px, times `fine`. */
  sizeCanvas(canvas: HTMLCanvasElement, fine: number): { dpr: number; w: number; h: number; changed: boolean };
  /** The canvas's CSS box in CSS px, as the browser last told it: no layout read. */
  cssBox(canvas: HTMLCanvasElement): { w: number; h: number };
  num(v: unknown, min: number, fallback: number): number;
  same(a: unknown, b: unknown): boolean;
  defaulted<T extends Options>(next: T, defaults: Options): T;
  hook(f: (...args: any[]) => void, ...args: unknown[]): void;
  /** Animation frames asked for only while frame(at) says to go on; wake() asks again; a new size of the canvas (or window) is told to resized(), and a resting loop runs a frame then. Out of view (`away`) none is asked for, woken or not, unless followed() says someone goes by its frames; it goes on by itself 300 px before the canvas comes in. */
  frameLoop(canvas: HTMLCanvasElement, frame: (at: number) => boolean, resized?: () => void, followed?: () => boolean): { wake(): void; readonly waiting: boolean; readonly away: boolean; stop(): void };
  /** A backdrop's time and its rests: its own clock (`flowed`) flows on in a rest, `now` says where the field is meanwhile, `last` is the moment last drawn; over(away) ends a rest (or, out of view still, goes on with it) and says whether the field moved on unseen. */
  timeline(start: number, last: number, options: () => { paused?: boolean; clock?: (() => number) | null }, speed: () => number, eased: ReturnType<typeof engine.easing>, slow: ReturnType<typeof engine.slowMachine>): {
    flowed: number; last: number; readonly now: number;
    outside(options: { clock?: (() => number) | null }): number; frame(now: number): number; rest(away: boolean): false; over(away: boolean): boolean;
  };
  /** The frames of a backdrop on its own clock (the ASCII one and obsidian): it rests while paused, at dim 0 or without WebGL, with nothing changed, nothing easing and no onFrame, and out of view unless it has an onFrame or an onDrawn. */
  frameClock(canvas: HTMLCanvasElement, backdrop: {
    options(): { paused?: boolean; clock?: (() => number) | null; onFrame?: ((...args: any[]) => void) | null; onDrawn?: ((...args: any[]) => void) | null; adapt?: boolean };
    slow: ReturnType<typeof engine.slowMachine>; eased: ReturnType<typeof engine.easing>; api: unknown; start: number;
    resize(): void; render(t: number): void; speed(): number; moment(flowed: number, at: number): number; still(): boolean; onGpu(): boolean;
  }): { touch(): void; wake(): void; draw(t: number): void; seek(t: number): void; readonly last: number; flowed: number; readonly waiting: boolean; stop(): void };
  /**
   * What a backdrop holds on the GPU: built now and when a lost context comes back, freed at stop() (which also lets go of the canvas).
   * shaders(), if given, lists the programs it needs ([fragment shader, vertex shader (QUAD_VS when left out)] each) and build is given them made:
   * side by side where the context can (KHR_parallel_shader_compile), nothing asked of them till the driver is done (asked each animation frame),
   * then build; `pending` meanwhile; ready() builds it now, waiting for the compiler. Without the extension they are made at once, one by one.
   */
  gpuResources<G>(canvas: HTMLCanvasElement, context: { gl: WebGLRenderingContext | null; restored(): void; release(): void }, what: string, build: (made?: Program[]) => G, free: (gpu: G) => void, built?: (gpu: G) => void, shaders?: () => [string, string?][]): { readonly gpu: G | null; readonly pending: boolean; make(): void; ready(): boolean; stop(): void };
  /** The option key a part drawn inside another's context is given its host under (carve's obsidian and ASCII backdrop, in carve). */
  readonly hosted: unique symbol;
};
type Program = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
