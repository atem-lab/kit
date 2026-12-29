// ATEM's shared tokens. tokens.css says the same in CSS: change both together.

export const colors = {
  black: '#000000',
  white: '#ffffff',
  fg: '#e6e6e6',
  dim: '#8a8a8a',
  line: 'rgba(255, 255, 255, 0.16)',
  cyan: '#2de2e6',
  blue: '#3d7bff',
  magenta: '#ff3d9a',
  yellow: '#ffd23f',
  green: '#3dff8a',
  orrery: '#e8264f',
  // The home page's warm white (text on the stone, cards) and the darker paper of its last sheet.
  paper: '#f2f0ea',
  sheet: '#dcd8cc',
};

export const ease = {
  out: 'cubic-bezier(0.16, 1, 0.3, 1)',
};

// The products. ink: the solid cursor's colour, and the product's one colour everywhere. ramp: the shades the colour
// cursor takes from the field (null: all of the field's colours). label: the name after `ATEM |`, as the site writes it;
// slug: its address. face: the label's typeface ('lab': ATEM's own). still: it has the colour cursor only, never a
// blinking one, and its label is in the name's ink (the backoffice, ATEM's own tool).
export const products = {
  atem: { name: 'ATEM', ink: colors.white, ramp: null },
  ns: { name: 'North Star', label: 'North Star', slug: 'north-star', ink: colors.cyan, ramp: ['#0b2a73', '#1f5fff', '#2de2e6', '#b4fdff'], face: 'mono' },
  orrery: { name: 'Orrery', label: 'orrery', slug: 'orrery', ink: colors.orrery, ramp: ['#5a0718', '#b3123c', '#e8264f', '#ff6f8a'], face: 'major' },
  backoffice: { name: 'Backoffice', label: 'Backoffice', slug: 'backoffice', ink: colors.white, ramp: ['#121218', '#6f8791', '#9fdcea', '#ffffff'], face: 'lab', still: true },
};

// The cursor blinks on for 55 % of 1.1 s. name.css (name-blink) says the same in CSS; the checks fail when the two
// say something else.
export const blink = { period: 1100, on: 0.55 };
export const blinkOn = (t) => (t % blink.period) < blink.period * blink.on;
