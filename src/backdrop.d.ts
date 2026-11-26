export { RAMP } from './field.js';
export const CELL: number;
export type Backdrop = { setTint(hex: string | null, amount: number): void; stop(): void };
export function backdrop(canvas: HTMLCanvasElement, options?: { fps?: number; gain?: number; saturation?: number; ink?: number; cell?: number }): Backdrop;
