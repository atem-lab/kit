// The pass.
import { check, frames, sleep } from './page.js';

// Pass: a click that opens elsewhere is left to the browser; a page reads where it came from once, and only its own.
{
  const { errors } = await import('../../src/errors.js');
  const fake = (stack, name = 'TypeError', message = 'mara@example.com said no') => ({ name, message, stack });
  const { leave, arrive } = await import('../../src/pass.js');
  await check('pass: a modified click, another button or another site is left to the browser', async () => {
    const a = document.createElement('a'); a.href = '/elsewhere/'; document.body.append(a);
    const click = (init) => { const e = new MouseEvent('click', { bubbles: true, cancelable: true, ...init }); Object.defineProperty(e, 'target', { value: a }); return e; };
    const out = [leave(click({ metaKey: true })), leave(click({ ctrlKey: true })), leave(click({ button: 1 })), leave(click({}), { href: 'https://example.com/' })];
    a.remove();
    return out.every((v) => v === false) ? true : `leave() took ${out}`;
  });
  await check('pass: reveal() keeps step with seek(k), and goes on by the clock when told nothing', async () => {
    const { reveal } = await import('../../src/pass.js');
    // A transition standing in for the browser's (a real one never gets ready under headless Chrome's virtual time).
    window.atemReveal = { ready: Promise.resolve(), types: new Set() };
    const r = await reveal({ x: 10, y: 10, duration: 1, radius: (k) => k * 1000 });
    const anim = document.getAnimations().find((a) => a.effect && a.effect.pseudoElement === '::view-transition-new(root)');
    if (!r || !anim) return `reveal gave ${r}, animation ${anim}`;
    r.seek(0.5); const at = anim.currentTime, paused = anim.playState;
    await sleep(400); const later = anim.playState, on = anim.currentTime; // (its clock may stand still in this runner)
    r.seek(1); const end = anim.playState; anim.cancel();
    return Math.abs(at - 500) < 1 && paused === 'paused' && later === 'running' && end === 'finished' ? true : `seek(0.5): ${at} ${paused}; after 400 ms ${later} ${on}; seek(1): ${end}`;
  });
  await check('pass: arrive() reads the address once, takes it out, and not a stale one', async () => {
    const was = location.href;
    const put = (at) => history.replaceState(null, '', location.pathname + location.search + `#atem-pass=40,30,${innerWidth},${innerHeight},77,${at}`);
    put(Date.now()); const one = arrive(), left = location.hash, two = arrive();
    put(Date.now() - 60000); const three = arrive();
    history.replaceState(null, '', location.pathname + location.search + '#talk'); const four = arrive(), kept = location.hash;
    history.replaceState(null, '', was);
    return one && one.x === 40 && one.y === 30 && one.time === 77 && left === '' && two === null && three === null && four === null && kept === '#talk' ? true : JSON.stringify([one, left, two, three, four, kept]);
  });
  await check('errors: a real error in a page is told once, and one that isn\'t ours is not', async () => {
    const got = [], target = new EventTarget();
    const stop = errors({ app: 'a', page: '/x', version: 'v', send: (r) => got.push(r) }).watch(target);
    let real; try { null.x; } catch (e) { real = e; }
    const say = (type, more) => target.dispatchEvent(Object.assign(new Event(type), more));
    say('error', { error: real }); say('error', { error: real }); say('unhandledrejection', { reason: fake('x@moz-extension://a/b.js:1:1') }); say('unhandledrejection', { reason: 'mara@example.com' });
    say('error', { error: null, message: 'ResizeObserver loop completed with undelivered notifications.', filename: location.href, lineno: 0, colno: 0 }); // nothing broke
    say('error', { error: null, filename: location.origin + '/old.js', lineno: 5, colno: 6 });
    stop(); say('error', { error: fake(`x@${location.origin}/late.js:1:1`) });
    await new Promise((r) => setTimeout(r, 0));
    const [a, b] = got, keys = 'v,where,kind,at,version,page';
    return (got.length === 2 && a.kind === 'TypeError' && a.at[0].file.endsWith('/scripts/check/pass.js') && a.at[0].line > 0 && a.where === 'browser' && Object.keys(a).join() === keys && b.kind === 'Thrown' && b.at[0].file === '/old.js') || JSON.stringify(got);
  });
  // Where leave() would go (the browser's own navigation, seen and called off).
  const going = (link, init, options) => {
    let to = null; const see = (e) => { to = e.destination.url; e.preventDefault(); };
    navigation.addEventListener('navigate', see);
    const e = new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 7, clientY: 9, detail: 1, ...init }); Object.defineProperty(e, 'target', { value: link });
    let took; try { took = leave(e, options); } finally { navigation.removeEventListener('navigate', see); }
    return { took, to, said: to && to.includes('#atem-pass=') ? to.split('#atem-pass=')[1].split(',') : [] };
  };
  const link = (href) => { const a = document.createElement('a'); a.href = href; a.textContent = 'x'; a.style.cssText = 'position:fixed;left:300px;top:200px;width:80px;height:20px'; document.body.append(a); return a; };
  await check('pass: from the keyboard it sweeps from the link\'s middle, from a click where the click was', () => {
    const a = link('/elsewhere/'), key = going(a, { clientX: 0, clientY: 0, detail: 0 }).said, click = going(a, {}).said;
    a.remove();
    return key[0] === '340' && key[1] === '210' && click[0] === '7' && click[1] === '9' ? true : `key ${key.slice(0, 2)}, click ${click.slice(0, 2)}`;
  });
  await check('pass: a place in this page, and a download, are left to the browser', () => {
    const a = link('#sec'), b = link('/elsewhere/file.zip'); b.download = '';
    const got = [going(a, {}), going(b, {})]; a.remove(); b.remove();
    return got.every((g) => g.took === false && g.to === null) ? true : JSON.stringify(got);
  });
  await check('pass: the link\'s own #place is there on arrival, and gone to', () => {
    const was = location.href, a = link('/elsewhere/?q=1#größe,%20und%20mehr&x'), hash = new URL(a.href).hash, out = [];
    const rec = going(a, {}).to; a.remove();
    history.replaceState(null, '', location.pathname + new URL(rec).hash);
    const there = document.createElement('p'); there.id = decodeURIComponent(hash.slice(1)); document.body.append(there);
    let seen = 0; there.scrollIntoView = () => { seen++; };
    const from = arrive(); if (!from || from.x !== 7) out.push(`arrived ${JSON.stringify(from)}`);
    if (location.hash !== hash) out.push(`the address says ${location.hash}, the link said ${hash}`);
    if (seen !== 1) out.push('it did not go there');
    history.replaceState(null, '', location.pathname + `#atem-pass=1,1,1,1,,${Date.now()},50%`); arrive(); // half an escape harms nothing
    if (location.hash !== '#50%') out.push(`half an escape: ${location.hash}`);
    there.remove(); history.replaceState(null, '', was);
    return out.length ? out.join('; ') : true;
  });
  await check('pass: without HEAD in the page, reveal() is kept by the first frame rather than never', async () => {
    const { reveal } = await import('../../src/pass.js'), was = window.atemReveal; delete window.atemReveal;
    let kept = false; reveal({ x: 1, y: 1, duration: 1, radius: () => 1 }).then(() => { kept = true; });
    await sleep(20); const early = kept; await frames(1); await sleep(5);
    if (was !== undefined) window.atemReveal = was;
    return !early && kept ? true : `before a frame ${early}, after ${kept}`;
  });
}
