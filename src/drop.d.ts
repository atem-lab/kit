export type Drop = {
  /** true: the product's colour spreads through the cursor. false: back to ink. Asked on the way, it turns from where it is. */
  go(colour: boolean): void;
  /** At rest at once, where it was going. */
  stop(): void;
};
/**
 * The cursor of a `.name` (name.css) between its ink and its colour, as typeName moves it. Draws only while it moves; WebGL
 * where there is any. spread: ms for the colour to spread. Default 1700.
 */
export function drop(el: Element & { dataset: DOMStringMap }, options?: { spread?: number }): Drop;
