// One breeze for the whole Second Wind site. Curtains, washing and paper all answer the same
// air, so a tap in one place is felt nearby. The air is still most of the time: a gust rises
// quickly, dies away over a couple of seconds, and nothing is drawn while it is calm.
const query = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export const calm = () => query?.matches ?? false;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));

const RISE = 320, FALL = 2600;
const gusts = [], sails = new Set();
let frame = 0;

const envelope = age => age < 0 ? 0 : age < RISE ? Math.sin(age / RISE * Math.PI / 2) : age > RISE + FALL ? 0 : (1 - (age - RISE) / FALL) ** 2;
function force(now) {
  let total = 0;
  for (let index = gusts.length - 1; index >= 0; index -= 1) {
    const age = now - gusts[index].at;
    if (age > RISE + FALL) gusts.splice(index, 1); else total += gusts[index].power * envelope(age);
  }
  return Math.min(1.5, total);
}

function blow(now) {
  const power = force(now);
  for (const sail of sails) if (sail.near) sail.draw(power, now / 1000);
  frame = gusts.length ? requestAnimationFrame(blow) : 0;
  if (!frame) for (const sail of sails) sail.draw(0, now / 1000);
}

/** Sends one gust through everything that is on screen. Power 1 is a good strong puff. */
export function gust(power = 1) {
  if (calm() || document.hidden) return;
  if (gusts.length > 3) gusts.shift();
  gusts.push({at: performance.now(), power});
  if (!frame) frame = requestAnimationFrame(blow);
}

/** Calls draw(force, seconds) while the air moves and the element is near the screen, then once at rest with force 0. */
export function sail(element, draw) {
  const entry = {draw, near: true};
  sails.add(entry);
  draw(0, 0);
  watch(element, near => { entry.near = near; }, {margin: '120px 0px', once: false});
}

/** Reports when an element enters (and, unless once, leaves) the screen. Measures against this page, so it also works in a frame. */
export function watch(element, report, {margin = '0px', threshold = 0, once = true} = {}) {
  if (!('IntersectionObserver' in globalThis)) { report(true); return; }
  const seen = (entries, observer) => {
    for (const {isIntersecting, boundingClientRect} of entries) {
      // Anything already scrolled past counts as seen, so a jump link never leaves work undone above.
      const passed = once && !isIntersecting && boundingClientRect.bottom < 0;
      if (once && !isIntersecting && !passed) continue;
      report(isIntersecting || passed);
      if (once) observer.disconnect();
    }
  };
  let observer;
  try { observer = new IntersectionObserver(seen, {root: document, rootMargin: margin, threshold}); }
  catch { observer = new IntersectionObserver(seen, {threshold}); }
  observer.observe(element);
}

/** Calls draw(progress) as the visitor scrolls: 0 when the element's top reaches the bottom of the screen, 1 when its bottom leaves the top. */
export function alongside(element, draw) {
  let near = false, queued = false;
  const update = () => {
    queued = false;
    const box = element.getBoundingClientRect(), view = document.documentElement.clientHeight;
    draw(clamp((view - box.top) / (view + box.height)));
  };
  const ask = () => { if (near && !queued) { queued = true; requestAnimationFrame(update); } };
  watch(element, value => { near = value; ask(); }, {margin: '60px 0px', once: false});
  addEventListener('scroll', ask, {passive: true});
  addEventListener('resize', ask, {passive: true});
  update();
}

const LEAF = 'M0-13C8-11 12-3 9 5 7 11 3 13 0 13-3 13-7 11-9 5-12-3-8-11 0-13Z';
const greens = ['#5f7f73', '#7f9a8c', '#3f6256', '#e0a33b'];
/** The layer loose leaves fly in. It is clipped at the sides, so they never widen the page. */
let layer;
const air = () => { if (!layer) { layer = document.createElement('div'); layer.className = 'sw-air'; layer.setAttribute('aria-hidden', 'true'); document.body.append(layer); } return layer; };

/** Loose eucalyptus leaves that lift off a point in the page and blow away. Decoration only. */
export function scatter(x, y, {count = 5, reach = 260, host = air()} = {}) {
  if (calm() || !Element.prototype.animate) return;
  for (let index = 0; index < count; index += 1) {
    const leaf = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    leaf.setAttribute('viewBox', '-14 -14 28 28');
    leaf.setAttribute('class', 'sw-loose-leaf');
    leaf.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', LEAF);
    path.setAttribute('fill', greens[index % greens.length]);
    leaf.append(path);
    const size = 12 + Math.random() * 12, far = reach * (.6 + Math.random() * .7), lift = 40 + Math.random() * 110, turn = 160 + Math.random() * 320;
    leaf.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px`;
    host.append(leaf);
    const at = (part, rise, opacity) => ({transform: `translate(${far * part}px,${rise}px) rotate(${turn * part}deg)`, opacity});
    const flight = leaf.animate([at(0, 0, 0), at(.08, -lift * .35, 1), at(.35, -lift, 1), at(.62, -lift * .55, 1), at(1, -lift * .9, 0)], {duration: 1300 + Math.random() * 900, delay: index * 45, easing: 'cubic-bezier(.25,.6,.45,1)', fill: 'both'});
    flight.onfinish = flight.oncancel = () => leaf.remove();
  }
}

/** Page position of an element's centre, for scatter(). */
export const centre = element => { const box = element.getBoundingClientRect(); return [box.left + scrollX + box.width / 2, box.top + scrollY + box.height / 2]; };

/** Counts a number up to where it already stands in the page. The real value is always the final text. */
export function countUp(element, {from = 0, to = Number(element.textContent), duration = 900} = {}) {
  if (calm() || !Number.isFinite(to) || from === to) { element.textContent = String(to); return; }
  const start = performance.now(), token = {};
  element.swCount = token;
  const tick = now => {
    if (element.swCount !== token) return;
    const part = clamp((now - start) / duration);
    element.textContent = String(Math.round(lerp(from, to, 1 - (1 - part) ** 3)));
    if (part < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/**
 * Arrivals. Anything marked data-arrive leans into the wind until it reaches the screen, then
 * settles. Text only ever shifts and tilts, it is never hidden. The gust crosses the page from
 * left to right, so things further right settle a moment later.
 */
export function startArrivals(root = document) {
  const items = [...root.querySelectorAll('[data-arrive]')];
  if (calm() || !('IntersectionObserver' in globalThis)) { for (const item of items) item.classList.add('is-here'); return; }
  const width = document.documentElement.clientWidth || 1;
  const height = document.documentElement.clientHeight;
  for (const item of items) {
    const box = item.getBoundingClientRect();
    // Already on screen when the page opens: leave it exactly where the visitor is reading it.
    if (box.top < height) { item.classList.add('is-here'); continue; }
    item.style.setProperty('--sw-late', `${Math.round(clamp(box.left / width) * 380)}ms`);
    watch(item, () => { item.classList.add('is-here'); if (item.dataset.arrive === 'gust') gust(.8); }, {margin: '0px 0px -6% 0px'});
  }
  document.documentElement.classList.add('sw-breezy');
}
