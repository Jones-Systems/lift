// Scroll and arrival helpers for Start Where You Are.
// 1. Text never waits. Arrivals move drawings and shapes, they do not blank words.
// 2. A waiting pose is only taken by something still out of sight, so a jump, a print or a
//    failed script always finds the finished picture.
// 3. Reduced motion keeps every finished picture and drops the travel.
const preference = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export const calm = () => preference?.matches ?? false;
export const onCalmChange = listener => preference?.addEventListener?.('change', listener);

export const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const mix = (from, to, amount) => from + (to - from) * amount;
export const easeOut = amount => 1 - (1 - clamp(amount)) ** 3;

/** Runs `step(eased, raw)` for `duration` ms. Returns a function that stops it where it is. */
export function tween(duration, step, {ease = easeOut, done} = {}) {
  let frame = 0, start = null;
  const tick = now => {
    start ??= now;
    const raw = clamp((now - start) / duration);
    step(ease(raw), raw);
    if (raw < 1) frame = requestAnimationFrame(tick); else done?.();
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

const arrivals = new WeakMap();
let watcher = null;
// The document is the root, not the window, so the margin also holds inside a review frame.
const watch = () => watcher ??= new IntersectionObserver(entries => {
  for (const {target, isIntersecting, boundingClientRect} of entries) {
    const item = arrivals.get(target), passed = boundingClientRect.bottom <= 0;
    if (!item) continue;
    if (!isIntersecting && !passed) { if (!item.waiting && !calm()) { item.waiting = true; item.wait?.(target); } continue; }
    watcher.unobserve(target); arrivals.delete(target);
    item.arrive(target, Boolean(item.waiting) && !passed && !calm());
  }
}, {root: document, rootMargin: '0px 0px -14% 0px'});

/**
 * Calls `arrive(element, play)` once when an element comes into view. `play` is false when it was
 * already visible, was jumped past, or motion is reduced: show it finished. `wait(element)` runs
 * while it is still below the window, to take a waiting pose.
 */
export function onArrive(targets, arrive, wait) {
  for (const element of targets) { arrivals.set(element, {arrive, wait}); watch().observe(element); }
}

const followers = new Set();
let running = 0, before = 0, resting = true;
const wake = () => { running ||= requestAnimationFrame(run); };
function run(now) {
  const elapsed = resting ? 16 : Math.min(64, now - before);
  before = now; running = 0;
  let moving = false;
  // Read every position first and write afterwards, so one frame costs one layout.
  const reads = [...followers].filter(item => item.visible).map(item => [item, clamp(item.measure(item.element.getBoundingClientRect(), innerHeight))]);
  for (const [item, target] of reads) {
    // The same trailing pace at 60 and 120 frames a second.
    let next = item.value === null || calm() ? target : target + (item.value - target) * Math.exp(-elapsed / item.settle);
    if (Math.abs(target - next) < .0005) next = target;
    if (next !== item.value) { item.value = next; item.apply(next); }
    if (next !== target) moving = true;
  }
  resting = !moving;
  if (moving) wake();
}

/** Ties a value from 0 to 1 to the visitor's own scrolling, both ways. It rests as soon as they do. */
export function follow(element, apply, {measure = (rect, height) => (height * .8 - rect.top) / Math.max(1, rect.height), settle = 110} = {}) {
  const item = {element, apply, measure, settle, value: null, visible: false};
  if (!followers.size) { addEventListener('scroll', wake, {passive: true}); addEventListener('resize', wake, {passive: true}); onCalmChange(wake); }
  followers.add(item);
  const sight = new IntersectionObserver(([entry]) => { item.visible = entry.isIntersecting; if (item.visible) wake(); }, {root: document, rootMargin: '20% 0px'});
  sight.observe(element);
  return {refresh() { item.value = null; wake(); }, stop() { followers.delete(item); sight.disconnect(); }};
}

/**
 * The mark behind the selected button slides to the new one. `group` holds the buttons,
 * `selector` finds the selected one. Survives a rebuild of the buttons. Style `.guided-slide`,
 * and make the selected button's own background transparent under `.guided-sliding`.
 */
export function slideChoice(group, selector) {
  const place = () => { const on = group.querySelector(selector); return on?.offsetWidth ? {on, key: on.textContent, left: on.offsetLeft, top: on.offsetTop, width: on.offsetWidth, height: on.offsetHeight} : null; };
  let last = place(), mark = null, playing = null;
  const settle = () => { playing?.cancel(); playing = null; mark?.remove(); mark = null; group.classList.remove('guided-sliding'); };
  new MutationObserver(records => {
    if (records.every(record => [...record.addedNodes, ...record.removedNodes].some(node => node.classList?.contains('guided-slide')))) return;
    const next = place(), from = last;
    if (!next) return;
    last = next;
    if (!from || next.key === from.key || calm()) return;
    settle();
    const style = getComputedStyle(next.on);
    mark = document.createElement('span');
    mark.className = 'guided-slide'; mark.setAttribute('aria-hidden', 'true');
    Object.assign(mark.style, {left: `${next.left}px`, top: `${next.top}px`, width: `${next.width}px`, height: `${next.height}px`, background: style.backgroundColor, borderRadius: style.borderRadius});
    group.append(mark); group.classList.add('guided-sliding');
    playing = mark.animate([{transform: `translate(${from.left - next.left}px,${from.top - next.top}px) scaleX(${from.width / next.width})`}, {transform: 'none'}], {duration: 320, easing: 'cubic-bezier(.3,1.35,.5,1)'});
    playing.onfinish = settle;
  }).observe(group, {subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-selected']});
}

/** Buttons that a shared script rebuilds on every press keep the keyboard where it was. */
export function keepFocus(group, key) {
  let held = null;
  group.addEventListener('focusin', event => { held = event.target.closest(`[${key}]`)?.getAttribute(key) ?? null; });
  group.addEventListener('focusout', event => { if (event.relatedTarget) held = null; });
  new MutationObserver(() => {
    if (held === null || document.activeElement !== document.body) return;
    group.querySelector(`[${key}="${held}"]`)?.focus({preventScroll: true});
  }).observe(group, {childList: true});
}
