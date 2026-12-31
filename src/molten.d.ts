import type { AgentTheme, AgentMood } from './agent.js';
export type MoltenState = {
  theme?: AgentTheme;
  think?: number;
  talk?: number;
  eat?: number;
  glad?: boolean;
  look?: [number, number];
  blink?: number;
  /** How loud the voice is now (0..1) while it talks; default a voice that isn't there. */
  amp?: number;
  /** How far its bands have flowed (default t + 40). */
  flow?: number;
  /** How far it has turned, in radians (default t × 0.3). */
  angle?: number;
  /** A picture of what is round it (the page's backdrop), mirrored as a sphere map. */
  world?: TexImageSource | Mirror | null;
  /** The same value as at the last call when the picture hasn't changed (it isn't sent again); undefined: sent every call. */
  worldStamp?: unknown;
};
export type Mirror = {
  canvas: HTMLCanvasElement; stamp: number;
  /** Copy the source now, on the GPU: from a backdrop's onDrawn, just after it has drawn. */
  copy(source: CanvasImageSource): void;
  /** Copy the source at the end of this task, if it isn't blank then: from a backdrop's onFrame (before it draws). */
  take(source: CanvasImageSource): void;
};
export function mirror(width?: number, height?: number): Mirror;
export function speech(t: number): number;
export function drawMolten(ctx: CanvasRenderingContext2D, size: number, t: number, state?: MoltenState): void;
export type MoltenOptions = { theme?: AgentTheme; world?: TexImageSource | Mirror | null; fps?: number; mood?: AgentMood; look?: [number, number] | null };
export type MoltenHandle = { set(next: MoltenOptions): void; stop(): void };
export function molten(canvas: HTMLCanvasElement, options?: MoltenOptions): MoltenHandle;
