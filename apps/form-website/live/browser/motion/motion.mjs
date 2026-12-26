// Motion for the web app and the public pages.
// Three rules hold everywhere: the page is finished before anything moves, so nothing waits for an animation;
// input always works mid-flight; and with reduced motion on, things appear where they belong.
import { characterOf, growth, turns } from './character.mjs';

const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
export const calm = () => reduced.matches;

/** Plays on top of the finished page. Returns null when nothing should move. `keep` allows a short fade in reduced motion. */
export function play(el, frames, { ms = 320, delay = 0, ease, keep = false } = {}) {
  if (!el?.animate || document.hidden || (calm() && !keep)) return null;
  if (calm()) return el.animate(frames.map(({ opacity = 1 }) => ({ opacity })), { duration: 120 });
  const { pace, ease: usual } = characterOf(el);
  return el.animate(frames, { duration: ms * pace, delay, easing: ease ?? usual, fill: 'backwards' });
}

const memory = { getItem: () => null, setItem() {} };
const session = () => {
  try {
    return globalThis.sessionStorage ?? memory;
  } catch {
    return memory; // storage can be blocked; the entrance then plays each time
  }
};
/** True the first time today in this tab, so coming back to a screen does not replay its entrance. */
export function first(key, store = session(), day = new Date().toDateString()) {
  const name = `form-seen:${key}`;
  if (store.getItem(name) === day) return false;
  store.setItem(name, day);
  return true;
}

/** Run `draw` when `el` comes into view, once. Its animations hold at the start only while the first edge shows, half a second at most. */
export function onSight(el, draw, { amount = 0.3, wait = 500, signal } = {}) {
  if (!el || calm() || typeof IntersectionObserver !== 'function') return;
  let held, timer;
  const go = () => {
    clearTimeout(timer);
    watch.disconnect();
    for (const animation of held ?? []) animation.play();
  };
  const hold = () => {
    held = [draw(el)].flat(3).filter(Boolean);
    for (const animation of held) animation.pause();
    timer = setTimeout(go, wait);
  };
  const watch = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    if (!held) hold();
    if (entry.intersectionRatio >= amount || entry.intersectionRect.height > innerHeight * 0.4) go();
  }, { threshold: [0, amount] });
  // Already in view: start before the first paint, so the finished drawing does not flash.
  const { top, bottom, height } = el.getBoundingClientRect(), shown = Math.min(bottom, innerHeight) - Math.max(top, 0);
  if (shown > 0) hold();
  if (shown >= height * amount && shown > 0) return go();
  watch.observe(el);
  signal?.addEventListener('abort', () => { clearTimeout(timer); watch.disconnect(); }, { once: true });
}

/** Cards and rows move the last bit into place, one after the other. Text stays readable the whole way. */
export function arrive(list, { ms = 460, from, step, delay = 0 } = {}) {
  const items = [...list], character = characterOf(items[0]);
  const [x, y] = from ?? character.from, order = turns(character.order, items.length);
  return items.map((el, i) =>
    play(el, [{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], {
      ms, delay: delay + Math.min(order[i] * (step ?? character.step), 320),
    }));
}

/** Small round things (checks, day marks, dots) land one after the other. */
export function land(list, { ms = 380, step, delay = 0, order } = {}) {
  const items = [...list], character = characterOf(items[0]);
  const turn = turns(order ?? character.order, items.length), gap = Math.min(step ?? character.step, 420 / Math.max(1, items.length));
  return items.map((el, i) =>
    play(el, [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { ms, delay: delay + turn[i] * gap, ease: character.pop }));
}

/** A line that writes itself: check marks, chart lines, strike-throughs. */
export function trace(path, { ms = 260, delay = 0, ease } = {}) {
  if (!path?.getTotalLength) return null;
  const length = path.getTotalLength();
  return play(path, [
    { strokeDasharray: `${length} ${length}`, strokeDashoffset: length },
    { strokeDasharray: `${length} ${length}`, strokeDashoffset: 0 },
  ], { ms, delay, ease });
}
/** A check that lands and is then drawn. */
export const check = (mark, { delay = 0 } = {}) => [
  play(mark, [{ transform: 'scale(.4)' }, { transform: 'scale(1)' }], { ms: 340, delay, ease: characterOf(mark).pop }),
  ...[...(mark?.querySelectorAll('path') ?? [])].map((path) => trace(path, { ms: 240, delay: delay + 60 })),
];

/** Keep something in step with an animation that is running, for example a number climbing with a line. */
export function follow(animation, update) {
  if (!animation) return;
  const step = () => {
    const at = animation.effect.getComputedTiming().progress;
    if (at === null || animation.playState === 'finished' || animation.playState === 'idle') return update(1);
    update(at);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const box = (el) => el.getBBox?.() ?? { width: el.offsetWidth, height: el.offsetHeight };
/**
 * Draw a chart in the order of its data. Marks say what they are:
 * data-grow="y|x" a bar, data-ride the number that travels on it, data-trace a line, data-pen the dot that draws it
 * (its stops in data-stops), data-ring a ring, data-land a dot that lands, data-unroll a band, data-wipe a line shown left to right.
 * A number inside a pen or beside a ring counts along with it, always at a value the data really has.
 */
export function drawChart(root, { delay = 0 } = {}) {
  const character = characterOf(root), all = (selector) => [...root.querySelectorAll(selector)], made = [];
  const bars = all('[data-grow]'), rides = all('[data-ride]'), order = turns(character.order, bars.length);
  const step = Math.min(character.step, 420 / Math.max(1, bars.length)), stops = growth[character.grow];
  bars.forEach((bar, i) => {
    const axis = bar.dataset.grow === 'x' ? 'X' : 'Y', late = delay + order[i] * step, ms = 520;
    // A swell has its own stops; easing all of them with a spring as well would wobble twice.
    const ease = stops.length > 2 ? 'cubic-bezier(.4, 0, .4, 1)' : character.ease;
    made.push(play(bar, stops.map((share) => ({ transform: `scale${axis}(${share})`, ...(character.grow === 'glow' && { opacity: share }) })), { ms, delay: late, ease }));
    const ride = rides.length === bars.length ? rides[i] : bar.parentNode.querySelector('[data-ride]');
    if (!ride) return;
    const size = box(bar)[axis === 'X' ? 'width' : 'height'];
    made.push(play(ride, stops.map((share) => ({ transform: axis === 'X' ? `translateX(${-(1 - share) * size}px)` : `translateY(${(1 - share) * size}px)` })), { ms, delay: late, ease }));
  });
  for (const band of all('[data-unroll]')) made.push(play(band, [{ transform: 'scaleX(0)' }, { transform: 'none' }], { ms: 420, delay }));
  for (const line of all('[data-trace]')) {
    const ms = 900, ease = 'cubic-bezier(.45, .05, .3, 1)', drawn = trace(line, { ms, delay, ease }), pen = line.parentNode.querySelector('[data-pen]');
    made.push(drawn);
    if (!drawn || !pen) continue;
    const points = pen.dataset.stops.split(' ').map((p) => p.split(',').map(Number)), end = points.at(-1);
    const lengths = points.map((p, i) => (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0)), total = lengths.reduce((a, b) => a + b, 0) || 1;
    let sofar = 0;
    const frames = points.map((p, i) => ({ offset: Math.min(1, (sofar += lengths[i]) / total), transform: `translate(${p[0] - end[0]}px, ${p[1] - end[1]}px)` }));
    made.push(play(pen, frames, { ms, delay, ease }));
    const text = pen.querySelector('text'), final = text?.textContent, values = pen.dataset.values?.split(',').map(Number);
    if (!final || !values) continue;
    follow(drawn, (at) => {
      const i = Math.max(1, frames.findIndex((frame) => frame.offset >= at)), { offset } = frames[i], before = frames[i - 1].offset;
      const share = offset > before ? Math.max(0, at - before) / (offset - before) : 1;
      text.textContent = at >= 1 ? final : (values[i - 1] + (values[i] - values[i - 1]) * share).toFixed(1);
    });
  }
  for (const line of all('[data-wipe]')) made.push(play(line, [{ clipPath: 'inset(-6px 100% -6px 0)' }, { clipPath: 'inset(-6px 0 -6px 0)' }], { ms: 620, delay, ease: 'cubic-bezier(.45, .05, .3, 1)' }));
  for (const ring of all('[data-ring]')) {
    const [share, whole] = ring.dataset.ring.split(' ');
    const drawn = play(ring, [{ strokeDasharray: `0 ${whole}` }, { strokeDasharray: `${share} ${whole}` }], { ms: 820, delay, ease: 'cubic-bezier(.45, .05, .2, 1)' });
    const text = ring.parentNode.querySelector('[data-count]'), final = text?.textContent;
    made.push(drawn);
    if (drawn && final) follow(drawn, (at) => { text.textContent = at >= 1 ? final : final.replace(text.dataset.count, Math.round(text.dataset.count * at)); });
  }
  made.push(...land(all('[data-land]'), { delay: delay + 380 }));
  return made.filter(Boolean);
}
/** Bars that already stand change height in place, for a new period or a new set. `before` is the earlier height, as a share. */
export const regrow = (bar, before, axis = 'Y') =>
  play(bar, [{ transform: `scale${axis}(${before})` }, { transform: 'none' }], { ms: 420 });

/** The selection slides from the old choice to the new one. The new choice is already selected; only its background travels. */
export function glide(from, to, { host = to?.parentElement, ms = 200 } = {}) {
  if (!from || !to || from === to || calm() || document.hidden) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  if (!a.width || !b.width) return;
  const style = getComputedStyle(to), ghost = document.createElement('i'), frame = host.getBoundingClientRect();
  ghost.className = 'form-glide';
  ghost.setAttribute('aria-hidden', 'true');
  const place = (r) => ({ transform: `translate(${r.left - frame.left - host.clientLeft + host.scrollLeft}px, ${r.top - frame.top - host.clientTop + host.scrollTop}px)`, width: `${r.width}px`, height: `${r.height}px` });
  Object.assign(ghost.style, { background: style.background, boxShadow: style.boxShadow, borderRadius: style.borderRadius, ...place(b) });
  host.querySelectorAll(':scope > .form-glide').forEach((old) => old.remove());
  host.dataset.gliding = '';
  to.dataset.glideTo = '';
  host.append(ghost);
  const done = () => { ghost.remove(); delete to.dataset.glideTo; if (!host.querySelector(':scope > .form-glide')) delete host.dataset.gliding; };
  const animation = play(ghost, [place(a), place(b)], { ms });
  if (animation) animation.finished.then(done, done);
  else done();
}

/** Reorder, filter, add or remove: whatever stays slides to its new spot, new things unfold, removed things shrink away. */
export function shift(items, change, { key = (el) => el, ms = 260 } = {}) {
  if (calm() || document.hidden) return change();
  const before = new Map([...items()].filter((el) => el.offsetParent).map((el) => [key(el), { el, rect: el.getBoundingClientRect() }]));
  const result = change();
  for (const el of items()) {
    if (!el.offsetParent) continue;
    const old = before.get(key(el)), now = el.getBoundingClientRect();
    before.delete(key(el));
    if (!old) play(el, [{ transform: 'scale(.94)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { ms });
    else if (Math.abs(old.rect.top - now.top) + Math.abs(old.rect.left - now.left) > 1)
      play(el, [{ transform: `translate(${old.rect.left - now.left}px, ${old.rect.top - now.top}px)` }, { transform: 'none' }], { ms });
  }
  for (const { el, rect } of before.values()) leave(el, rect);
  return result;
}
/** A copy of something that has just gone, fading where it stood. It cannot be clicked, focused or read out. */
export function leave(el, rect, { ms = 170 } = {}) {
  if (calm() || document.hidden || !rect.width) return;
  const ghost = el.cloneNode(true);
  ghost.classList.add('form-ghost');
  ghost.hidden = false;
  ghost.inert = true;
  ghost.setAttribute('aria-hidden', 'true');
  ghost.removeAttribute('id');
  for (const child of ghost.querySelectorAll('[id]')) child.removeAttribute('id');
  Object.assign(ghost.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  document.body.append(ghost);
  const animation = ghost.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.96)' }], { duration: ms, easing: 'ease-in', fill: 'forwards' });
  animation.finished.then(() => ghost.remove(), () => ghost.remove());
}

/** New words take the old ones' place with a small roll. The text itself changes at once. */
export function say(el, text, { up = true } = {}) {
  if (!el || el.textContent === text) return;
  el.textContent = text;
  play(el, [{ transform: `translateY(${up ? 55 : -55}%)`, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { ms: 240, keep: true });
}
/** A gentle "over here", for something that is in the way of what was pressed. */
export const nudge = (el) =>
  play(el, [0, -5, 4, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { ms: 320, ease: 'ease-out' });

/* ---------- a new theme flows across the page ---------- */
const far = (x, y, w, h) => Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
const px = (points) => `polygon(${points.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`;
/** Light with a soft edge, opening from one point. */
const glow = (x, y, w, h, hard) => {
  const full = (2 * far(x, y, w, h)) / hard, at = (size) => ({ maskSize: `${size}px ${size}px`, maskPosition: `${x - size / 2}px ${y - size / 2}px` });
  const mask = { maskImage: `radial-gradient(closest-side, #000 ${hard * 100}%, transparent)`, maskRepeat: 'no-repeat' };
  return [{ ...mask, ...at(0) }, { ...mask, ...at(full) }];
};
export const washes = {
  sun: (x, y, w, h) => ({ ms: 620, ease: 'cubic-bezier(.3, 0, .2, 1)', frames: glow(x, y, w, h, 0.8) }),
  lamp: (x, y, w, h) => ({ ms: 620, ease: 'cubic-bezier(.35, 0, .25, 1)', frames: glow(x, y, w, h, 0.45) }),
  // The curve of the horizon climbs from the bottom edge.
  horizon: (x, y, w, h) => {
    const r = Math.max(w, h) * 1.5;
    return { ms: 560, ease: 'cubic-bezier(.4, 0, .15, 1)', frames: [r + h, r].map((down) => ({ clipPath: `circle(${r}px at 50% ${down}px)` })) };
  },
  // Late sun sinks from the top.
  dusk: (x, y, w, h) => {
    const r = Math.max(w, h) * 1.5;
    return { ms: 580, ease: 'cubic-bezier(.5, 0, .2, 1)', frames: [-r, h - r].map((down) => ({ clipPath: `circle(${r}px at 50% ${down}px)` })) };
  },
  // A slice of citrus spins open from where you touched.
  burst: (x, y, w, h) => {
    const star = (size, turn) => px(Array.from({ length: 24 }, (_, i) => {
      const r = size * (i % 2 ? 0.72 : 1), a = (i / 24) * 2 * Math.PI + turn;
      return [x + r * Math.cos(a), y + r * Math.sin(a)];
    }));
    return { ms: 560, ease: 'cubic-bezier(.3, 0, .2, 1)', frames: [[0, 0], [1, 0.9]].map(([share, turn]) => ({ clipPath: star((far(x, y, w, h) / 0.7) * share, turn) })) };
  },
  // A straight poster edge, corner to corner.
  cut: (x, y, w, h) => ({ ms: 560, ease: 'cubic-bezier(.75, 0, .15, 1)', frames: [-h * 0.5, w + h * 0.5].map((edge) => ({ clipPath: px([[-h, 0], [edge + h * 0.25, 0], [edge - h * 0.25, h], [-h, h]]) })) }),
  // The tide comes in, draws back, and covers the sand.
  tide: (x, y, w, h) => {
    const swell = Math.max(28, w * 0.05), edge = (reach, phase) => px([[-swell * 2, 0], ...Array.from({ length: 25 }, (_, i) => [reach + swell * Math.sin((i / 24) * Math.PI * 3 + phase), (i / 24) * h]), [-swell * 2, h]]);
    return { ms: 700, ease: 'linear', frames: [[-swell, 0, 0], [w * 0.42, 1.6, 0.38], [w * 0.3, 2.6, 0.56], [w + swell, 5, 1]].map(([reach, phase, offset]) => ({ clipPath: edge(reach, phase), offset, easing: 'ease-in-out' })) };
  },
};
let washing;
/** Apply a theme and let it cross the page in that theme's own way. `apply` runs right away; clicks keep working underneath. */
export function wash(apply, { x = innerWidth / 2, y = 0, to } = {}) {
  washing?.skipTransition();
  if (!document.startViewTransition || document.hidden) return apply();
  const root = document.documentElement;
  root.dataset.washing = '';
  const transition = (washing = document.startViewTransition(apply));
  transition.ready.then(() => {
    const { pace, wash: shape } = to ? characterOf({ closest: () => ({ dataset: { formTheme: to } }) }) : characterOf(root);
    if (calm()) return root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, pseudoElement: '::view-transition-new(root)' });
    const { ms, ease, frames } = washes[shape](x, y, innerWidth, innerHeight);
    return root.animate(frames, { duration: ms * Math.min(pace, 1.3), easing: ease, fill: 'both', pseudoElement: '::view-transition-new(root)' });
  }).catch(() => undefined); // skipped by the next choice: the theme is already applied
  transition.finished.finally(() => { if (washing === transition) { washing = undefined; delete root.dataset.washing; } });
}
/** One thing that lives on in the next screen travels there: `name` is set on it before and after the change. */
export function carry(change, find, name = 'form-carry') {
  const was = find();
  if (!document.startViewTransition || !was || calm() || document.hidden) return change();
  washing?.skipTransition();
  const root = document.documentElement;
  root.dataset.carrying = '';
  was.style.viewTransitionName = name;
  let now;
  const transition = document.startViewTransition(() => {
    was.style.viewTransitionName = '';
    change();
    now = find();
    if (now) now.style.viewTransitionName = name;
  });
  transition.finished.finally(() => { if (now) now.style.viewTransitionName = ''; delete root.dataset.carrying; });
}
