// Colors and measures of the crew's landscape and of the pages it opens onto. Aqua sky, gold light, apricot ridges and
// green hills by day; deep teal and the studio's denim by night.
import type { Edition } from '../../contract';
import type { Landscape } from './model';

type Hills = { sky: string; sun: string; far: string; near: string; ink: string };
const days: Record<Edition, Hills> = {
  dawn: { sky: '#d1f0f1', sun: '#ffbd43', far: '#f99b6d', near: '#43998d', ink: '#17524f' },
  pace: { sky: '#b5e4eb', sun: '#ffcf52', far: '#fa7953', near: '#375878', ink: '#13243d' },
  grove: { sky: '#e2ecce', sun: '#f6bb56', far: '#c1c576', near: '#649174', ink: '#214b3f' },
};

/** `text` always meets AA on both `sky` and `ray`, so the name stays readable wherever the light falls. */
/** `dome` and `beam` are the same light as seen on the Together page, and `daybreak` is the one that fills its sky. */
export type Scenery = Hills & { ray: string; cloud: string; text: string; trail: string; dome: string; beam: string; daybreak: string };
const daylight = { dome: '#fff5da', beam: '#ffe7ad', daybreak: '#fff1cc' };
export function scenery(edition: Edition, art: Landscape): Scenery {
  const day = days[edition];
  if (art === 'moon') return {
    sky: '#17394a', sun: '#ffe3a2', far: '#5885a0', near: '#345e78', ink: '#17524f',
    ray: '#1e4354', cloud: '#fff0c0', text: '#fff6dd', trail: '#91b9c9',
    dome: '#1e4354', beam: '#345e78', daybreak: '#345e78',
  };
  if (art === 'tide') return {
    sky: '#ffe7c9', sun: '#f3944d', far: '#91d3ca', near: '#43998d', ink: day.ink,
    ray: '#fff5da', cloud: '#fffced', text: '#143f3d', trail: '#fff6c9', ...daylight,
  };
  return { ...day, ray: '#fff6d8', cloud: '#fffced', text: '#143f3d', trail: '#fff0be', ...daylight };
}

export const horizon = {
  /** A tall phone and a small one. `hills` is the strip under the name where nothing is written. */
  tall: { nav: 48, height: 154, hills: 62, sun: 28, low: 32, high: 80, overlap: 13 },
  short: { nav: 46, height: 122, hills: 42, sun: 22, low: 22, high: 56, overlap: 13 },
  /** The same landscape as a slim bar, and the taller one that stands where the tabs were while someone writes. */
  slim: { bar: 52, barLarge: 64, gap: 2, hills: 25, sun: 11, low: 15, high: 34, name: 21, nameLeft: 38, sunRoom: 32, facts: 14 },
  writing: { hills: 44, sun: 17, low: 28, high: 56 },
  /** From here the header starts out slim: the whole landscape would take a third of the screen. */
  cramped: 700,
  title: { size: 30, line: 34, sizeShort: 27, lineShort: 31, sizeLarge: 24, lineLarge: 28, track: -0.6 },
  tab: { inset: 4, max: 420, letter: 10 },
  /** Fills the status bar above the page with the same sky on a phone. */
  above: 80,
  /** The light around the sun, as multiples of its radius: the halo, then the beams from their start to their end. */
  light: { beams: 16, halo: 2.57, from: 1.29, reach: 7, half: 0.6 },
  /** The sky ends this far above the picture's edge, where only the land's own paper is. */
  tuck: 2,
  cloud: { right: -18, top: '47%' }, birds: { left: '87%', top: 52, topShort: 42 }, middle: '50%',
  /** Where the sun stands, clear of the name on its left. `words` keeps the same distance free. */
  sunAt: { tall: 0.73, short: 0.75, summit: 0.65 }, words: { tall: 120, short: 100 },
  /** The land is drawn 85 tall: room for a summit to stand in, the strip of 66, and 3 of plain paper under it. */
  drawn: 85 / 66, under: 3 / 66,
  /** The soft patches on a full moon. */
  seas: '#f6d791',
  stars: [['46%', '14%'], ['58%', '50%'], ['66%', '27%'], ['93%', '42%'], ['86%', '59%']],
  /** Softens whatever scrolls up under the tabs. */
  veil: 12,
  shadow: { opacity: 0.12, radius: 14, y: 4, lift: 3, room: 24 },
  gap: 5,
} as const;

export const together = {
  arc: { tall: { radius: 136, face: 58, sun: 50, hills: 46 }, short: { radius: 106, face: 48, sun: 38, hills: 32 } },
  /** Seats keep at least this distance from the hills, and never stand further apart than `apart` degrees. */
  seats: { edge: 15, apart: 44 },
  /** The dome of light reaches a little way behind the tabs. */
  dome: 10,
  /** The light that opens over the whole sky on a full morning, as a multiple of the dome. It is wider than it is high. */
  daybreak: { reach: 1.62, wide: 2, low: 0.3, near: 0.55 },
  /** On either side of the dome at night. */
  stars: [['5%', '36%'], ['15%', '43%'], ['80%', '39%'], ['89%', '34%'], ['94%', '47%']],
  number: { size: 28, line: 34, sizeShort: 25, track: -0.6 },
  /** The cloud in the feelings. */
  cloud: '#fffdf8', rain: '#2a6385',
  /** A small mark in a circle with its words beneath. In large text the circle moves beside the words. */
  pick: { circle: 56, mark: 32, quarter: '25%' },
  card: { width: 232, face: 46, ring: 5, hint: 0.78 },
  /** Below `tight` a keyboard is up, and the card being prepared needs the height more than the lines about it do. */
  dock: { tight: 430, face: 26 },
  week: { rise: 74, sun: 28, trail: 18, head: 28, resting: 10 },
  news: { mark: 42, step: 20 },
  max: 520,
} as const;

export const people = { face: 88, faceSmall: 74, drop: 20, ring: 4, bleed: 40, third: '33.3%', half: '50%', spare: '48%' } as const;
