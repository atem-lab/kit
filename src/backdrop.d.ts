export { RAMP } from './field.js';
export const CELL: number;
export type Theme = 'dark' | 'light';
export const THEMES: Record<Theme, { background: string; ink: number; weight: number }>;
export type BackdropOptions = {
  /** dark: glyphs lit on black; light: ink printed on paper. Default 'dark'. */
  theme?: Theme;
  /** The page under it. Default: the theme's ('#000000' / '#f3f3f3'). */
  background?: string;
  /** The ribbon the field's hue runs along, any number of colours (a loop). Default: STOPS. */
  colors?: readonly string[];
  /** How much of the screen the forms cover: 0.5 sparse … 2 dense. Default 1. */
  density?: number;
  /** How heavy the glyphs print. Default: dark 1.4, light 1.55. */
  ink?: number;
  /** Brightness of the glyphs. Default 1.4. */
  gain?: number;
  /** 0 grey … 1 full colour. Default 1. */
  saturation?: number;
  /** How fast it flows; 0 holds still. Default 1. */
  speed?: number;
  /** How big the forms are. Default 1. */
  scale?: number;
  /** Device px per glyph cell. Default 9. */
  cell?: number;
  /** The share of the top that fades out (0: none). Default 0.14. */
  calm?: number;
  /** How much shows: 0 none … 1 all. Default 1. */
  dim?: number;
  /** The glyphs, lightest to heaviest. Default RAMP. */
  ramp?: string;
  /** The glyphs' face. Default 'JetBrains Mono'. */
  font?: string;
  /** The glyphs' weight. Default: dark 500, light 700. */
  weight?: number;
  /** Steps per second of the flow. Default 30. */
  fps?: number;
  /** The time in seconds, to drive it from outside. Default: its own clock. */
  clock?: (() => number) | null;
  /** true: draw only on frame(t) or set(). Default false. */
  paused?: boolean;
  /** false: no field, only empty cells (a mask still covers with them). Default true. */
  field?: boolean;
  /** true: a canvas that shows the page through where a mask leaves it open. Set at creation. Default false. */
  transparent?: boolean;
  /** Called every animation frame before drawing. */
  onFrame?: ((backdrop: Backdrop, dt: number) => void) | null;
};
export type MaskMode = 'off' | 'covering' | 'revealing' | 'covered';
export const MASK_MODES: Record<MaskMode, number>;
export const DEFAULTS: Required<Omit<BackdropOptions, 'background' | 'ink' | 'weight' | 'onFrame' | 'clock'>> & { clock: null; onFrame: null };
export type Backdrop = {
  set(options: BackdropOptions): void;
  setTint(hex: string | null, amount: number): void;
  setDim(value: number): void;
  setMask(mode: MaskMode, progress?: number): void;
  frame(t: number): void;
  readonly options: BackdropOptions;
  stop(): void;
};
export function backdrop(canvas: HTMLCanvasElement, options?: BackdropOptions): Backdrop;
