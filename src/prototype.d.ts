import type { LookHandle, LookOptions } from './looks.js';
export type PrototypeLook = 'aura';
export type PrototypeOptions = Omit<LookOptions, 'look' | 'relief' | 'polish' | 'spread'> & { look?: PrototypeLook };
export type Prototype = LookHandle;
/** The looks prototype() draws; the first is its default. */
export const PROTOTYPES: readonly PrototypeLook[];
/** A prototype backdrop (aura): beside the backdrops, not in their place; free to change or go in any version. */
export function prototype(canvas: HTMLCanvasElement, options?: PrototypeOptions): Prototype;
