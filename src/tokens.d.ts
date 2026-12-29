export type ProductKey = 'atem' | 'ns' | 'orrery' | 'backoffice';
export type Product = { name: string; label?: string; slug?: string; ink: string; ramp: string[] | null; face?: 'mono' | 'major' | 'lab'; still?: boolean };
export const colors: {
  black: string; white: string; fg: string; dim: string; line: string;
  cyan: string; blue: string; magenta: string; yellow: string; green: string; orrery: string;
  paper: string; sheet: string;
};
export const ease: { out: string };
export const products: Record<ProductKey, Product>;
export const blink: { period: number; on: number };
export function blinkOn(t: number): boolean;
