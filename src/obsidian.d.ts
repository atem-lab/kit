import type { LookDefaults, LookHandle, LookOptions } from './looks.js';
export type ObsidianOptions = Omit<LookOptions, 'look' | 'size' | 'lift'>;
export type Obsidian = LookHandle;
/** Obsidian's own defaults (density 0.39, speed 0.57, brightness 0.88, relief 0.8, polish 11, …). */
export const OBSIDIAN: LookDefaults;
/** The obsidian backdrop: the field as the relief of a black, polished stone. Beside the ASCII one (backdrop.js). */
export function obsidian(canvas: HTMLCanvasElement, options?: ObsidianOptions): Obsidian;
