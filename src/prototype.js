// Prototypes: looks being tried out, beside the backdrops (backdrop.js: ascii; obsidian.js), not in their place: free
// to change or go in any version. Drawn by the looks engine (looks.js), where their options are listed. Now one:
//
//   aura   the field many times enlarged and blurred: a few big, soft clouds of colour under a matt grain. When the
//          screen goes nearly dark it brings in another place of the field, slowly, so it never goes out.
//
//   import { prototype } from '@atem-lab/kit/prototype.js';
//   const p = prototype(canvas, { look: 'aura' });   // the same handle as the backdrops'
import { look } from './looks.js';

/** The looks prototype() draws; the first is its default. */
export const PROTOTYPES = ['aura'];

export function prototype(canvas, options = {}) {
  return look(canvas, options, PROTOTYPES);
}
