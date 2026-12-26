// The pen line through the sample week. It is routed between the screens from their real positions,
// then follows the visitor's own scrolling, forwards and back.
import {calm} from './variant-guide-pen.mjs';
import {playFigure} from './variant-guide-figures.mjs';

const n = value => value.toFixed(1);
/** One loose stroke with an open arrowhead at its end. Points are [x, y]; a and b are the pulls. */
const stroke = (from, a, b, to) => {
  const angle = Math.atan2(to[1] - b[1], to[0] - b[0]), head = turn => `${n(to[0] - 15 * Math.cos(angle + turn))} ${n(to[1] - 15 * Math.sin(angle + turn))}`;
  return `M${n(from[0])} ${n(from[1])}C${n(a[0])} ${n(a[1])} ${n(b[0])} ${n(b[1])} ${n(to[0])} ${n(to[1])}M${head(.55)}L${n(to[0])} ${n(to[1])}L${head(-.6)}`;
};
const loop = (from, at, size, to) => `M${n(from[0])} ${n(from[1])}C${n(from[0])} ${n(from[1] + 30)} ${n(at[0] + size)} ${n(at[1] - size)} ${n(at[0] + size)} ${n(at[1])}C${n(at[0] + size)} ${n(at[1] + size)} ${n(at[0] - size)} ${n(at[1] + size)} ${n(at[0] - size)} ${n(at[1])}C${n(at[0] - size)} ${n(at[1] - size)} ${n(at[0] + size * 1.6)} ${n(at[1] - size * .6)} ${n(to[0])} ${n(to[1])}l-13 -7m13 7l-5 -14`;

export function route(screens) {
  const [mon, wed, fri, end] = screens.map(box => ({...box, right: box.left + box.width, low: box.top + box.height, mid: box.left + box.width / 2}));
  if (wed.left > mon.right) {
    const gap = wed.left - mon.right;
    return stroke([mon.right + 10, mon.top + 70], [mon.right + gap * .8, mon.top + 34], [wed.mid - 40, wed.top - 150], [wed.mid - 6, wed.top - 14])
      + stroke([wed.left - 8, wed.top + 262], [wed.left - gap * .75, wed.top + 268], [fri.mid + 40, fri.top - 92], [fri.mid + 12, fri.top - 14])
      + stroke([fri.right + 10, fri.top + 236], [fri.right + gap * .7, fri.top + 236], [end.left - gap * .8, end.top + 84], [end.left - 12, end.top + 92]);
  }
  // Stacked: a small loop carries the line from the foot of one screen to the next day.
  return [[mon, wed], [wed, fri], [fri, end]].map(([a, b], index) => {
    const x = index % 2 ? a.mid + 20 : a.mid;
    return loop([x, a.low + 10], [x - 14, a.low + 50], 13, [index % 2 ? 190 : 130, a.low + 104]);
  }).join('');
}

export function start(root = document) {
  const walk = root.querySelector('[data-path]'), svg = walk?.querySelector('svg'), line = svg?.querySelector('path');
  if (!line) return;
  const still = calm(), cards = [...walk.querySelectorAll('[data-week-screen]')];
  for (const card of cards) card.addEventListener('guide:arrive', () => card.querySelectorAll('[data-figure]').forEach((item, index) => setTimeout(playFigure, 500 + index * 260, item, {reps: 1})));
  let length = 0, queued = false, top = 0, bottom = 1;
  const draw = () => {
    queued = false;
    if (still) return;
    const progress = Math.min(1, Math.max(0, (innerHeight * .7 - walk.getBoundingClientRect().top - top) / (bottom - top)));
    line.style.strokeDashoffset = n(length * (1 - progress));
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  const lay = () => {
    // Offsets ignore each screen's tilt, so the line does not chase their motion. Shifted days are added back.
    const boxes = cards.map(card => {
      const day = card.closest('li'), shift = new DOMMatrix(getComputedStyle(day).transform).m42;
      let left = 0, y = shift;
      for (let node = card; node && node !== walk; node = node.offsetParent) { left += node.offsetLeft; y += node.offsetTop; }
      return {left, top: y, width: card.offsetWidth, height: card.offsetHeight};
    });
    if (boxes.length !== 4) return;
    svg.setAttribute('viewBox', `0 0 ${walk.clientWidth} ${walk.clientHeight}`);
    line.setAttribute('d', route(boxes));
    length = Math.ceil(line.getTotalLength()) + 2; top = boxes[0].top + 40; bottom = boxes[3].top;
    if (!still) line.style.strokeDasharray = `${length}`;
    draw();
  };
  if ('ResizeObserver' in globalThis) new ResizeObserver(lay).observe(walk); else lay();
  if (still) return;
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) { addEventListener('scroll', queue, {passive: true}); queue(); }
    else removeEventListener('scroll', queue);
  }, {rootMargin: '30% 0px'}).observe(walk);
}
