/** The classic script each page has in its <head>, before anything else (keeps the browser's transition, holds the new page until reveal()). */
export const HEAD: string;
/** Leave by a link's click, keeping the click's point and the field's time for the next page; false when the click is left to the browser. */
export function leave(event: MouseEvent | null, options?: { href?: string; time?: number }): boolean;
/** Whether this page came by leave(): the click in this page's CSS px and the field's time, or null (read once). */
export function arrive(): { x: number; y: number; time: number | null } | null;
/** The new page within a circle round (x, y) growing as radius(k) (k: the share of its time gone), the page left outside it, during the browser's view transition; kept as it starts (or at once without one), with seek(k): the reveal at k of its time (0..1, 1 ends it), for carve's sweep({ step }); undefined without a transition. */
export function reveal(options: { x: number; y: number; duration: number; radius: (k: number) => number }): Promise<{ seek: (k: number) => void } | undefined>;
