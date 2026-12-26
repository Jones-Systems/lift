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
/** `dome` and `beam` are the same light as seen on the Together page. */
export type Scenery = Hills & { ray: string; cloud: string; text: string; trail: string; dome: string; beam: string; seat: string };
const daylight = { dome: '#fff5da', beam: '#ffe7ad', seat: '#fcfbf7' };
export function scenery(edition: Edition, art: Landscape): Scenery {
  const day = days[edition];
  if (art === 'moon') return {
    sky: '#17394a', sun: '#ffe3a2', far: '#5885a0', near: '#345e78', ink: '#17524f',
    ray: '#1e4354', cloud: '#fff0c0', text: '#fff6dd', trail: '#91b9c9',
    dome: '#17394a', beam: '#345e78', seat: '#21495b',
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
  title: { size: 30, line: 34, sizeShort: 27, lineShort: 31, sizeLarge: 24, lineLarge: 28, track: -0.6 },
  tab: { inset: 4, max: 420, letter: 10 },
  /** Fills the status bar above the page with the same sky on a phone. */
  above: 80,
  ray: 150,
  cloud: { right: -26, top: '46%' }, birds: { left: '87%', top: 52, topShort: 42 }, middle: '50%',
  /** Where the sun stands, clear of the name on its left. `words` keeps the same distance free. */
  sunAt: { tall: '73%', short: '75%', summit: '65%' }, words: { tall: 120, short: 100 },
  /** Room above the hills for a summit to stand in. The land is drawn 82 tall, of which the lowest 66 is the strip. */
  peak: 82 / 66,
  stars: [['46%', '14%'], ['58%', '50%'], ['66%', '27%'], ['93%', '42%'], ['86%', '59%']],
  /** Softens whatever scrolls up under the tabs. */
  veil: 12,
  shadow: { opacity: 0.12, radius: 14, y: 4, lift: 3 },
  gap: 5,
} as const;

export const together = {
  arc: { tall: { radius: 136, face: 58, sun: 50, hills: 46 }, short: { radius: 106, face: 48, sun: 38, hills: 32 } },
  number: { size: 28, line: 34, track: -0.6 },
  /** The moon in the feelings. */
  night: '#345e78',
  /** A small sun in a circle with its words beneath. In large text the circle moves beside the words. */
  pick: { circle: 56, mark: 34, hop: 5 },
  dash: '#d9c28c', halo: 12,
  field: { height: 52 },
  card: { width: 214, drop: 16, face: 46 },
  week: { rise: 74, sun: 28, trail: 18, head: 28, resting: 10 },
  news: { mark: 42, step: 20 },
  max: 520,
} as const;

export const people = { face: 88, faceSmall: 74, drop: 20, ring: 4, bleed: 40, third: '33.3%', half: '50%', spare: '48%' } as const;
