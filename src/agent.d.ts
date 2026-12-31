export type AgentTheme = 'dark' | 'light';
export type AgentColors = { front: string; mid: string; back: string; accent: string; eye: string };
export const AGENT_GLYPHS: string;
export const AGENT_TILT: number;
export type Point = [number, number, number];
export function lattice(n: number): Point[];
export function projector(spin: number, tilt?: number): (x: number, y: number, z: number) => Point;
export function shade(x: number, y: number, z: number): number;
export function glyphIndex(b: number, n?: number): number;
export function nearEye(x: number, y: number, eye: { x: number; y: number; rx: number; ry: number }, kx?: number, ky?: number): boolean;
export const AGENT_THEMES: Record<AgentTheme, AgentColors>;
export type AgentState = {
  theme?: AgentTheme;
  colors?: Partial<AgentColors>;
  /** How far it has turned, in radians (default t × (spin + think × 1.4)): give it when spin or think changes as it goes. */
  angle?: number;
  spin?: number;
  think?: number;
  talk?: number;
  eat?: number;
  glad?: boolean;
  look?: [number, number];
  blink?: number;
};
export function drawAgent(ctx: CanvasRenderingContext2D, size: number, t: number, state?: AgentState): void;
export function resetAgentGlyphs(): void;
/** The frames of a living one (agent, molten): draw() in each, none asked for while the canvas is out of view (it goes on 300 px before it comes in). Returns stop(). */
export function whileSeen(canvas: HTMLCanvasElement, draw: () => void): () => void;
export type LivingOptions = { theme?: AgentTheme; fps?: number; mood?: AgentMood; look?: [number, number] | null };
export type Living<O> = { set(options: LivingOptions & Partial<Omit<O, keyof LivingOptions>>): void; stop(): void };
/** What a living one is, whatever draws it: agent() and molten() are this with drawAgent and drawMolten. */
export function living<O extends LivingOptions>(canvas: HTMLCanvasElement, options: O, draw: (ctx: CanvasRenderingContext2D, size: number, now: { t: number; think: number; talk: number; angle: number; flow: number; glad: boolean; look: [number, number] }, options: O) => void): Living<O>;
export type AgentMood = 'idle' | 'thinking' | 'talking' | 'glad';
export type Agent = { set(options: { mood?: AgentMood; theme?: AgentTheme; colors?: Partial<AgentColors>; look?: [number, number] | null; fps?: number }): void; stop(): void };
export function agent(canvas: HTMLCanvasElement, options?: { theme?: AgentTheme; colors?: Partial<AgentColors>; look?: [number, number] | null; fps?: number; mood?: AgentMood }): Agent;
