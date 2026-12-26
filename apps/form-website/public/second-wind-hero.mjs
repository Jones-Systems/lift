// The curtain, plant and paper slip in the opening room. The same drawing function makes the
// still picture in the page and every moving frame, so the two always meet.
import {gust, sail, scatter, calm, watch} from './second-wind-breeze.mjs';

const round = value => Math.round(value * 10) / 10;
function curtain({top, hem, drop, reach, lift, tones, bands}) {
  const folds = tones.length, steps = 9;
  const point = (fold, down, force, time) => {
    const part = fold / folds, from = top[0] + (top[1] - top[0]) * part, to = hem[0] + (hem[1] - hem[0]) * part;
    const flap = Math.sin(down * 5.2 - time * 5.4 + part * 2.6);
    return [
      from + (to - from) * down ** .8 + 5 * Math.sin(down * 6 + fold * 1.7) * down + force * (reach * down ** 1.7 * (.75 + part * .4) + 26 * down * flap),
      100 + drop * down - force * lift * down ** 2.2 * (.5 + part * .8) + force * 12 * down * Math.sin(time * 4.2 + part * 5)
    ];
  };
  const line = points => points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L');
  const paths = (force, time) => {
    const edges = Array.from({length: folds + 1}, (_, fold) => Array.from({length: steps}, (_, step) => point(fold, step / (steps - 1), force, time)));
    const strips = tones.map((fill, fold) => ({fill, opacity: .93, d: `M${line(edges[fold])}L${line([...edges[fold + 1]].reverse())}Z`}));
    const stripes = bands.map(([down, thick, fill]) => {
      const upper = edges.map((_, fold) => point(fold, down, force, time)), lower = edges.map((_, fold) => point(fold, down + thick, force, time));
      return {fill, opacity: .85, d: `M${line(upper)}L${line(lower.reverse())}Z`};
    });
    const outline = [...edges[0], ...[...edges[folds]].reverse()].map(([x, y]) => [x + 9 + force * 8, y + 7]);
    return [{fill: '#8a6a3c', opacity: .13, d: `M${line(outline)}Z`}, ...strips, ...stripes];
  };
  return {paths};
}

export const curtains = {
  left: curtain({top: [300, 452], hem: [286, 440], drop: 600, reach: 190, lift: 110, tones: ['#fffaf0', '#f3e5cf', '#fffdf8', '#eedcc2', '#fff8ea', '#f3e5cf', '#fffdf8'], bands: [[.86, .035, '#7a4069'], [.915, .016, '#e0a33b']]}),
  right: curtain({top: [668, 742], hem: [676, 758], drop: 600, reach: 120, lift: 70, tones: ['#f3e5cf', '#fffdf8', '#eedcc2', '#fffaf0'], bands: [[.86, .035, '#7a4069'], [.915, .016, '#e0a33b']]})
};

export function start() {
  watch(document.querySelector('.sw-hero-app'), () => document.querySelector('.sw-hero').classList.add('is-changed'), {threshold: .45});
  const room = document.querySelector('.sw-hero'), slip = room.querySelector('[data-slip]'), plant = room.querySelector('[data-sway]');
  const drapes = [...room.querySelectorAll('[data-drape]')].map(group => [curtains[group.dataset.drape], [...group.children]]);
  sail(room, (force, time) => {
    for (const [cloth, nodes] of drapes) cloth.paths(force, time).forEach(({d}, index) => nodes[index].setAttribute('d', d));
    slip.style.rotate = `${round(-1.5 - force * (7 + 3 * Math.sin(time * 5)))}deg`;
    plant.style.transform = `rotate(${round(force * (4 + 1.6 * Math.sin(time * 6)))}deg)`;
  });
  if (calm()) return;
  // The first gust follows the drawn underline out of the headline. Later ones follow the pointer.
  const words = room.querySelector('h1 em');
  setTimeout(() => {
    gust(1.05);
    const box = words.getBoundingClientRect(), home = room.getBoundingClientRect();
    scatter(box.right - home.left - 30, box.bottom - home.top, {count: 7, reach: Math.min(620, home.width * .5), host: room});
  }, 650);
  let last = 0;
  room.querySelector('.sw-hero-art').addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || event.timeStamp - last < 900 || Math.abs(event.movementX) + Math.abs(event.movementY) < 6) return;
    last = event.timeStamp; gust(.55);
  });
}
