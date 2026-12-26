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
for (const [selector, path] of parts) {
  if (document.querySelector(selector)) import(path).then(part => part.start()).catch(error => console.error('Second Wind part skipped', path, error));
}
startArrivals();
// Pressing a main button is felt in the air around it.
document.addEventListener('click', event => { if (event.target.closest?.('.v-button,.k-shortcut')) gust(.7); });
