// Starts the Second Wind pages. Each part looks after itself: if one fails, the page stays whole.
import './variations.mjs';
import {startArrivals, gust} from './second-wind-breeze.mjs';

const parts = [
  ['.sw-window', './second-wind-hero.mjs'],
  ['.sw-line', './second-wind-line.mjs'],
  ['[data-sw-body]', './second-wind-body.mjs'],
  ['[data-sw-rooms]', './second-wind-rooms.mjs'],
  ['[data-sw-week],.demo-panel', './second-wind-week.mjs'],
  ['[data-sw-pages]', './second-wind-pages.mjs']
];
// The parts can change how tall they are as they start, so a link to one place on the page finds it again
// once they are ready, unless the visitor has already moved.
let moved = false;
for (const kind of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(kind, () => { moved = true; }, {once: true, passive: true});
const ready = parts.filter(([selector]) => document.querySelector(selector)).map(([, path]) =>
  import(path).then(part => part.start()).catch(error => console.error('Second Wind part skipped', path, error)));
const place = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
if (place) {
  const land = () => { if (!moved) place.scrollIntoView({behavior: 'instant'}); };
  Promise.all([...ready, document.fonts?.ready]).then(() => { requestAnimationFrame(land); setTimeout(land, 400); });
}
startArrivals();
// Pressing a main button is felt in the air around it.
document.addEventListener('click', event => { if (event.target.closest?.('.v-button,.k-shortcut')) gust(.7); });
