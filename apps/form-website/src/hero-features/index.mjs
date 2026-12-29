import {onePhone} from './one-phone.mjs';
import {oneDay} from './one-day.mjs';
import {outOfTheScreen} from './out-of-the-screen.mjs';

/** Three ways to show the same app at work, each its own page beside the existing designs. */
export const heroFeaturePages = () => Object.entries({'hero-one-phone': onePhone, 'hero-one-day': oneDay, 'hero-out-of-the-screen': outOfTheScreen}).map(([id, render]) => ({path: `variations/${id}/index.html`, html: render()}));
