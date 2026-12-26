// Browser entry for The Field Guide. Every part is optional: the page reads the same without it.
import {startArrivals} from './variant-guide-pen.mjs';

const parts = ['./variant-guide-strip.mjs', './variant-guide-demo.mjs', './variant-guide-body.mjs', './variant-guide-pages.mjs', './variant-guide-path.mjs'];
startArrivals(document);
for (const part of parts) import(part).then(module => module.start?.(document)).catch(() => {});
