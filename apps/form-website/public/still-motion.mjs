// Shared motion helpers for Still. Everything here is an enhancement: the page reads
// completely without it, and nothing a visitor taps waits for it.
import {buildSession} from './session-model.mjs';

const query = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
/** True when the visitor asked for less motion. Read it at the moment of moving, not once. */
export const reduced = () => query?.matches ?? false;

/**
 * Marks elements that are still below the screen with `data-await`, then swaps it for
 * `data-here` once they come into view and calls `onArrive(element)` one time.
 * Elements already on screen are never put back into a waiting state, so nothing flashes.
 * CSS may only use `[data-await]` for shapes and small offsets; words stay readable.
 */
export function arrive(target, onArrive = () => {}, {amount = .25, margin = '0px 0px -8% 0px'} = {}) {
  const elements = typeof target === 'string' ? [...document.querySelectorAll(target)] : [target].flat().filter(Boolean);
  const land = element => { delete element.dataset.await; element.dataset.here = ''; onArrive(element); };
  if (reduced() || !('IntersectionObserver' in globalThis)) { elements.forEach(land); return; }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting || entry.boundingClientRect.bottom < 0) { observer.unobserve(entry.target); land(entry.target); }
  }, {threshold: amount, rootMargin: margin});
  for (const element of elements) {
    if (element.getBoundingClientRect().top > innerHeight) element.dataset.await = '';
    observer.observe(element);
  }
}

/** Calls back with `true` or `false` as an element enters or leaves the screen, to rest idle motion. */
export function whileVisible(element, callback) {
  if (!element) return;
  if (!('IntersectionObserver' in globalThis)) { callback(true); return; }
  new IntersectionObserver(([entry]) => callback(entry.isIntersecting)).observe(element);
}

/** Follows the shared example session: runs once now, then after each real change. */
export function onSession(callback) {
  const scope = document.querySelector('[data-session-scope]');
  if (!scope) return;
  const read = () => ({mode: scope.dataset.mode, minutes: Number(scope.dataset.minutes), equipment: scope.dataset.equipment});
  let last = JSON.stringify(read());
  callback(buildSession(read()), {first: true, scope});
  new MutationObserver(() => {
    const now = JSON.stringify(read());
    if (now === last) return;
    last = now; callback(buildSession(read()), {first: false, scope});
  }).observe(scope, {attributes: true, attributeFilter: ['data-mode', 'data-minutes', 'data-equipment']});
}
