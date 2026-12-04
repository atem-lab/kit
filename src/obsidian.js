// Obsidian: ATEM's field as the relief of a black, polished stone. Only the ridges the light catches show, their ends
// split into colours; leaning to a colour (setTint), the highlights take it whole from 0.8. A backdrop beside the ASCII
// one (backdrop.js, `ascii`), with the same handle; drawn by the looks engine (looks.js), where its options are listed.
//
//   import { obsidian } from '@atem-lab/kit/obsidian.js';
//   const o = obsidian(canvas);                      // the canvas is sized by CSS; it follows it
//   o.setTint('#e8264f', 0.82);  o.setDim(0.5);  o.set({ speed: 0.3 });  o.stop();
import { LOOKS, look } from './looks.js';

/** Obsidian's own defaults: density 0.39, speed 0.57, brightness 0.88, relief 0.8, polish 11, spread 0.5, fps 30 … */
export const OBSIDIAN = LOOKS.obsidian;

export function obsidian(canvas, options = {}) {
  return look(canvas, options, ['obsidian']);
}
