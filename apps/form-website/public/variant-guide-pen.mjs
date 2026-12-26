// The Field Guide's blue pen. The markup is drawn on the server, so every mark is already on the
// page without a script. With motion allowed, marks below the fold wait and are drawn on arrival.
const shapes = {
  circle: {box: '0 0 200 80', d: 'M58 9C108 1 176 6 191 32c12 26-44 42-100 43C40 76 5 62 8 38 11 16 62 5 118 7c22 1 40 4 52 10'},
  underline: {box: '0 0 200 16', d: 'M3 9C40 3 86 4 118 6c28 2 54 2 79-1M30 14c44-5 92-5 138-2'},
  swipe: {box: '0 0 200 40', d: 'M6 22C60 15 130 25 194 17'},
  tally: {box: '0 0 64 44', d: 'M8 5C7 16 8 28 6 40M22 4c-1 12 0 24-2 36M36 5c-1 11 0 23-2 34'},
  arrow: {box: '0 0 80 60', d: 'M6 8c10 30 32 42 62 41M54 37l16 12-18 8'}
};
const svg = (kind, extra = '') => `<svg class="pen-mark pen-${kind}" viewBox="${shapes[kind].box}"${['arrow', 'tally'].includes(kind) ? '' : ' preserveAspectRatio="none"'} aria-hidden="true" focusable="false"${extra}><path pathLength="1" d="${shapes[kind].d}"/></svg>`;

/** Marks around already escaped text. `pen.arrow()` stands alone. */
export const pen = {
  circle: html => `<span class="pen" data-arrive>${html}${svg('circle')}</span>`,
  underline: html => `<span class="pen" data-arrive>${html}${svg('underline')}</span>`,
  swipe: html => `<span class="pen" data-arrive>${svg('swipe')}<span class="pen-text">${html}</span></span>`,
  tally: html => `<span class="pen" data-arrive>${html}${svg('tally')}</span>`,
  arrow: (className = '') => `<span class="pen-arrow-wrap ${className}" data-arrive aria-hidden="true">${svg('arrow')}</span>`
};

export const calm = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Arrivals. Anything marked `data-arrive` that starts below the fold gets data-arrive="wait",
 * then "in" once it scrolls into view. Each part of the page decides in CSS what that looks like.
 * `guide:arrive` fires on the element at the same moment, for motion that needs a script.
 * Large pieces wait until enough of them is on screen for the movement to be seen.
 */
export function startArrivals(root = document) {
  const items = [...root.querySelectorAll('[data-arrive]')];
  if (calm() || !('IntersectionObserver' in globalThis)) return;
  const watch = share => new IntersectionObserver((entries, watcher) => {
    for (const entry of entries) {
      if (!entry.isIntersecting && entry.boundingClientRect.top > 0) continue;
      watcher.unobserve(entry.target);
      entry.target.dataset.arrive = 'in';
      entry.target.dispatchEvent(new CustomEvent('guide:arrive'));
    }
  }, {rootMargin: `0px 0px -${share}% 0px`});
  const small = watch(12), large = watch(36);
  // Measure everything first, then write, so the page is laid out once.
  const boxes = items.map(item => item.getBoundingClientRect());
  items.forEach((item, index) => {
    const {top, height} = boxes[index], tall = height > innerHeight * .4;
    if (top > innerHeight * (tall ? .64 : .88)) item.dataset.arrive = 'wait';
    (tall ? large : small).observe(item);
  });
}
