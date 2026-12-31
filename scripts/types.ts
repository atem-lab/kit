// The kit's types as an app meets them (npm run types, tsc by tsconfig.json): every module by its package name, its main
// functions with the options a page gives. It is only checked, never run. Each @ts-expect-error is an option that must
// be refused: a type grown loose enough to take it fails here too.
import { engine, hexLin, stopsFrom, THEMES, type Theme } from '@atem-lab/kit/field.js';
import { ascii, DEFAULTS, MASK_MODES, type Ascii, type AsciiOptions } from '@atem-lab/kit/ascii.js';
import { obsidian, OBSIDIAN, type Obsidian } from '@atem-lab/kit/obsidian.js';
import { carve, pace, SWEEP, type Carve } from '@atem-lab/kit/carve.js';
import { HEAD, leave, arrive, reveal } from '@atem-lab/kit/pass.js';
import { agent, drawAgent, lattice, projector, shade, glyphIndex, nearEye, living, whileSeen, type Agent } from '@atem-lab/kit/agent.js';
import { molten, drawMolten, mirror, speech, type Mirror, type MoltenHandle } from '@atem-lab/kit/molten.js';
import { icon, word, wordWidth, og, faviconSvg, ATEM_HTML, ATEM_SPACING } from '@atem-lab/kit/mark.js';
import { nameHTML, typeName, TYPING, type NameTyper } from '@atem-lab/kit/name.js';
import { colors, products, blink, blinkOn, ease, type ProductKey } from '@atem-lab/kit/tokens.js';
import { EARLY, errors, strip, type Errors, type Report } from '@atem-lab/kit/errors.js';

declare const canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, link: HTMLAnchorElement, t: number;

// The field.
const theme: Theme = 'light', paper: string = THEMES[theme].background;
const linear: [number, number, number] | null = hexLin('#2de2e6'), stops: Float32Array = stopsFrom(['red', '#fff']);
const gl: WebGLRenderingContext | null = engine.takeContext(canvas, { alpha: false }).gl;
// @ts-expect-error a theme is dark or light
THEMES.sepia;

// The backdrops.
const options: AsciiOptions = { theme, colors: ['#e8264f'], density: 1.6, background: paper, clock: null, onFrame: (b, dt) => b.setDim(dt), onDrawn: null };
const b: Ascii = ascii(canvas, options);
b.set({ paused: true, ramp: ' .#', field: false }); b.setTint('#e8264f'); b.setTint(null, 0); b.setMask('revealing', 0.4); b.frame(t); b.stop();
const numbers: number[] = [DEFAULTS.density, MASK_MODES.covered, b.quality, OBSIDIAN.speed, pace(), pace(0.5), SWEEP.duration];
// @ts-expect-error a density is a number
ascii(canvas, { density: '1.6' });
// @ts-expect-error no such option
ascii(canvas, { colour: '#e8264f' });
// @ts-expect-error no such mask
b.setMask('half');

const w: Mirror = mirror();
const o: Obsidian = obsidian(canvas, { brightness: 0.8, onDrawn: () => w.copy(canvas), onFrame: () => w.take(canvas) });
o.at(o.time); o.set({ fps: 24 });
// @ts-expect-error the glyphs' option, not the stone's
obsidian(canvas, { ramp: ' .#' });

const c: Carve = carve(canvas, { face: 'stone', live: 0, paused: true, font: 'JetBrains Mono' });
c.set({ start: 64, fresh: true, paused: false });
const swept: Promise<void> = c.sweep({ x: 10, y: 20, to: 'glyphs', step: (k) => c.front(10, 20, k) });
// @ts-expect-error glyphs or stone
carve(canvas, { face: 'ascii' });
// @ts-expect-error fresh is for set(), not for making one
carve(canvas, { fresh: true });

// The pass.
link.addEventListener('click', (e) => { const left: boolean = leave(e, { time: o.time }); return left; });
const from = arrive();
if (from) reveal({ x: from.x, y: from.y, duration: 1.4, radius: (k) => c.front(from.x, from.y, k) }).then((r) => r?.seek(1));
// @ts-expect-error a reveal needs its radius
reveal({ x: 0, y: 0, duration: 1.4 });

// The agent: look is held by a pair, and let go by null, at the start as in set().
const a: Agent = agent(canvas, { look: [0, 0], theme: 'dark', mood: 'idle', fps: 30, colors: { eye: '#fff' } });
agent(canvas); agent(canvas, { look: null });
const rest: () => void = whileSeen(canvas, () => drawAgent(ctx, 620, t)); rest();
a.set({ mood: 'thinking', look: [-0.1, 0] }); a.set({ look: null }); a.stop();
drawAgent(ctx, 620, t, { think: 1, look: [-0.1, 0], theme: 'light' });
const dots: number[] = lattice(100).map(([x, y, z]) => glyphIndex(shade(...projector(t)(x, y, z))));
const clear: boolean = nearEye(0, 0, { x: 0, y: 0, rx: 1, ry: 2 });
// @ts-expect-error look is a pair
agent(canvas, { look: [0] });
// @ts-expect-error no such mood
a.set({ mood: 'sad' });

// Molten.
const m: MoltenHandle = molten(canvas, { world: w, look: [0, 0], mood: 'glad' });
molten(canvas, { look: null, world: canvas });
m.set({ mood: 'talking', world: null, look: null }); m.stop();
drawMolten(ctx, 620, t, { glad: true, world: canvas, worldStamp: 3, amp: speech(t), look: [0, 0] });
// @ts-expect-error a world is a picture or a mirror, not its address
molten(canvas, { world: 'world.png' });
// @ts-expect-error one frame's look is a pair or left out
drawMolten(ctx, 620, t, { look: null });

// The mark, the name, the tokens.
const product: ProductKey = 'ns';
icon(ctx, 32); icon(ctx, 180, { product, mode: 'bleed' }); og(ctx, 1200, 630, product);
const wide: number = word(ctx, { m: 40, base: 34, product, bare: true }) - wordWidth(ctx, { m: 40, product });
const typer: NameTyper = typeName(link, { reduced: false, type: TYPING.type, settle: TYPING.settle });
const typed: Promise<void> = typer.to(null), said: Promise<void> = typer.say('Hello');
const text: string[] = [HEAD, ATEM_HTML, faviconSvg(product), nameHTML(product, { bare: true }), colors.cyan, ease.out, products.orrery.ink];
const shown: boolean = blinkOn(t % blink.period), spaced: number = ATEM_SPACING[0];
// @ts-expect-error one cursor: no variants
word(ctx, { m: 40, base: 34, variant: 'solid' });
// @ts-expect-error a name needs its baseline
word(ctx, { m: 40 });
// @ts-expect-error no such product
icon(ctx, 32, { product: 'north-star' });

// Errors: a page, a server's function, a way of its own to hand them over.
const mine: Errors = errors({ app: 'atem-lab.com', version: '1', page: () => location.pathname });
const unwatch: () => void = mine.watch(); unwatch();
const kept: Report[] = [];
const guarded: (n: number) => Promise<string> = errors({ app: 'x', where: 'server', own: ['/var/task/'], send: (r) => kept.push(r) }).guard((n: number) => String(n));
mine.report('anything').then(() => guarded(1));
const line: number | undefined = strip(new Error(EARLY), ['/']).at[0]?.line;
// @ts-expect-error an app has a name
errors({ version: '1' });
// @ts-expect-error a browser or a server
errors({ app: 'x', where: 'phone' });

// An agent of one's own: the living one's parts, and the angle kept by whoever draws.
drawAgent(ctx, 100, t, { think: 1, angle: 1.2 });
living(canvas, { fps: 20, mood: 'idle' }, (c, size, now) => drawAgent(c, size, now.t, { ...now })).set({ mood: 'thinking' });
// @ts-expect-error the stone has an angle, no rate
drawMolten(ctx, 100, t, { spin: 1 });
