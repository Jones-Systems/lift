// Browser entry for The Field Guide. Every part is optional: the page reads the same without it.
import {startArrivals} from './variant-guide-pen.mjs';

const parts = ['./variant-guide-strip.mjs', './variant-guide-demo.mjs', './variant-guide-body.mjs', './variant-guide-pages.mjs', './variant-guide-path.mjs'];
startArrivals(document);
for (const part of parts) import(part).then(module => module.start?.(document)).catch(() => {});

// The closing button goes back to the plan and folds it once more. Without this it is a plain link.
document.querySelector('[data-fold-again]')?.addEventListener('click', () => {
  import('./variant-guide-strip.mjs').then(strip => strip.replay?.()).catch(() => {});
});
