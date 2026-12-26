// Shared motion for the website directions. Three rules hold everywhere:
// 1. Text is never hidden while it waits to move. Entrances shift or draw; they do not blank.
// 2. A waiting pose exists only under `html.motion`, a class this module sets once the
//    browser has reported what is on screen. No script, or a failed one, means no waiting.
// 3. Reduced motion keeps every finished picture and drops the travel.

const preference = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
export const calm = () => preference?.matches ?? false;

export const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const mix = (from, to, amount) => from + (to - from) * amount;
export const easeOut = amount => 1 - (1 - clamp(amount)) ** 3;

/** How far an element has travelled up the window: 0 when its top reaches `enter`, 1 when its bottom reaches `leave`. */
export function travel(rect, height, {enter = .9, leave = .5} = {}) {
  const start = height * enter, end = height * leave - rect.height;
  return start === end ? 1 : clamp((start - rect.top) / (start - end));
}

/** One step of a follower that trails its target, the same at 60 and 120 frames a second. */
export function trail(current, target, elapsed, settle = 110) {
  const next = target + (current - target) * Math.exp(-elapsed / settle);
  return Math.abs(target - next) < .0005 ? target : next;
}

/** Runs `step(eased, raw)` for `duration` ms and returns a function that stops it where it is. */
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
function watch() {
  // The document is the root, not the window, so margins also hold inside a review frame.
  return watcher ??= new IntersectionObserver(entries => {
    // What is already on screen, or was passed by a jump, takes its finished pose at once.
    for (const entry of entries) {
      const item = arrivals.get(entry.target);
      if (!item || item.done) continue;
      const passed = entry.boundingClientRect.bottom <= 0;
      if (!entry.isIntersecting && !passed) { if (!item.seen && !calm()) item.wait?.(entry.target); item.seen = true; continue; }
      item.done = true; watcher.unobserve(entry.target);
      const play = item.seen && !passed && !calm();
      entry.target.dataset.in = play ? 'play' : 'still';
      item.arrive?.(entry.target, play);
    }
    document.documentElement.classList.add('motion');
  }, {root: document, rootMargin: '0px 0px -16% 0px', threshold: 0});
}

/**
 * Marks elements `data-in` once, when they come into view: `play` to move, `still` to be found finished.
 * `arrive(element, play)` runs then; `wait(element)` runs while it is still out of sight, to take a waiting pose.
 */
export function onArrive(targets, arrive, wait) {
  for (const element of targets) {
    element.dataset.arrive = ''; arrivals.set(element, {arrive, wait, seen: false, done: false}); watch().observe(element);
  }
}

const followers = new Set();
let running = 0, before = 0, resting = true;
function run(now) {
  const elapsed = resting ? 16 : Math.min(64, now - before);
  before = now; running = 0;
  let moving = false;
  // Read every position first and write afterwards, so one frame costs one layout.
  const height = innerHeight, reads = [...followers].filter(item => item.visible).map(item => [item, clamp(item.measure(item.element.getBoundingClientRect(), height))]);
  for (const [item, target] of reads) {
    const next = item.value === null || calm() ? target : trail(item.value, target, elapsed, item.settle);
    if (next !== item.value) { item.value = next; item.apply(next); }
    if (next !== target) moving = true;
  }
  resting = !moving;
  if (moving) wake();
}
function wake() { if (!running) running = requestAnimationFrame(run); }

/** Ties a value from 0 to 1 to the visitor's own scrolling. It rests as soon as they do. */
export function follow(element, apply, {measure = travel, settle = 110} = {}) {
  const item = {element, apply, measure, settle, value: null, visible: false};
  if (!followers.size) {
    addEventListener('scroll', wake, {passive: true}); addEventListener('resize', wake, {passive: true}); preference?.addEventListener?.('change', wake);
  }
  followers.add(item);
  new IntersectionObserver(([entry]) => { item.visible = entry.isIntersecting; if (item.visible) wake(); }, {root: document, rootMargin: '15% 0px 15% 0px'}).observe(element);
}

/** The selected mark slides from the old choice to the new one instead of blinking across. */
function slideChoice(group, selector) {
  const place = () => { const on = group.querySelector(selector); if (!on || !on.offsetWidth) return null; return {on, key: on.textContent, left: on.offsetLeft, top: on.offsetTop, width: on.offsetWidth, height: on.offsetHeight}; };
  let last = place(), mark = null, playing = null;
  const settle = () => { playing = null; mark?.remove(); mark = null; group.classList.remove('is-sliding'); };
  new MutationObserver(records => {
    if (records.every(record => record.target === mark || [...record.addedNodes, ...record.removedNodes].some(node => node === mark))) return;
    const next = place(), from = last;
    if (!next || !from || next.key === from.key) { last = next ?? last; return; }
    last = next;
    if (calm()) return;
    const start = playing ? {left: mark.offsetLeft + new DOMMatrix(getComputedStyle(mark).transform).e, top: mark.offsetTop + new DOMMatrix(getComputedStyle(mark).transform).f, width: mark.getBoundingClientRect().width} : from;
    playing?.cancel(); settle();
    const style = getComputedStyle(next.on);
    mark = document.createElement('span');
    mark.className = 'slide-mark'; mark.setAttribute('aria-hidden', 'true');
    Object.assign(mark.style, {left: `${next.left}px`, top: `${next.top}px`, width: `${next.width}px`, height: `${next.height}px`, background: style.backgroundColor, borderRadius: style.borderRadius, boxShadow: style.boxShadow});
    group.append(mark); group.classList.add('is-sliding');
    playing = mark.animate([{transform: `translate(${start.left - next.left}px,${start.top - next.top}px) scaleX(${start.width / next.width})`}, {transform: 'none'}], {duration: 300, easing: 'cubic-bezier(.3,1.25,.5,1)'});
    playing.onfinish = settle;
  }).observe(group, {subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-selected']});
}

/** A changed number rolls the way it went: up for more, down for less. */
function rollNumber(element) {
  let last = Number(element.textContent);
  new MutationObserver(() => {
    const next = Number(element.textContent), from = last;
    last = next;
    if (next === from || !Number.isFinite(next) || !Number.isFinite(from) || calm()) return;
    const step = next > from ? .55 : -.55;
    element.animate([{transform: `translateY(${step}em)`, opacity: .15}, {transform: 'none', opacity: 1}], {duration: 320, easing: 'cubic-bezier(.2,1.3,.4,1)'});
  }).observe(element, {childList: true, characterData: true, subtree: true});
}

/** A newly opened sample tab arrives from the side its tab is on. */
function slideTabs(panel) {
  const tabs = [...panel.querySelectorAll('[data-demo-tab]')];
  let last = tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true');
  new MutationObserver(() => {
    const next = tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true'), from = last;
    last = next;
    if (next === from || next < 0 || calm()) return;
    document.getElementById(tabs[next].getAttribute('aria-controls'))?.animate([{transform: `translateX(${next > from ? 22 : -22}px)`, opacity: .4}, {transform: 'none', opacity: 1}], {duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)'});
  }).observe(panel, {subtree: true, attributes: true, attributeFilter: ['aria-selected']});
}

/** Shared controls answer a touch the same way in every direction. */
export function enliven(root = document) {
  for (const group of root.querySelectorAll('.k-seg')) slideChoice(group, '[aria-pressed=true]');
  for (const group of root.querySelectorAll('.demo-tabs')) slideChoice(group, '[aria-selected=true]');
  for (const total of root.querySelectorAll('[data-view=total],[data-demo-duration],strong[data-demo-count]')) rollNumber(total);
  root.querySelectorAll('.demo-panel').forEach(slideTabs);
}

if (typeof document !== 'undefined' && 'IntersectionObserver' in globalThis) enliven(document);
