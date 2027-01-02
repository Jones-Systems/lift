// The colors of the first check, in one place: white and full green first, then clear soft tones with a job each. Nothing here is gray or gray-green.
import { daylight } from '../daylight/shared/tokens';
import { wardrobe } from '../movements/figure/body/cast';
import { palettes, type Palette } from '../whole/look';

export const fresh: Palette = {
  ...daylight, page: '#fdfcf7', soft: '#2f6456', line: '#b9e2cd', quiet: '#e2f6ea', quietDown: '#c6ebd6', chosen: '#c4efd6', stage: '#cff1ee', stageDeep: '#35a08455', careSoft: '#ffedc2', stopSoft: '#ffe9e3',
};
/** Large fields of color and what each is for. Light enough for ink on top. */
export const field = {
  /** Moving along with the person. */ move: '#cff1ee', /** Balance and holds. */ steady: '#ffe9b0', /** Strength. */ strong: '#c9efd3', /** What you found out. */ found: '#fff4d9', /** What changes in the plan. */ plan: '#dcf5e4', /** Your own picture: a warm room. */ room: '#ffe3c8',
} as const;
/** When a reading can't be told: words on white with a dashed dark green edge, and no color inside. */
export const unsure = { backgroundColor: '#ffffff', borderColor: '#0b4a3d', borderStyle: 'dashed', borderWidth: 1.5 } as const;
const hex = (color: string) => parseInt(color.slice(1), 16);
/** Runs once, before the first screen is drawn. Things people hold and lean on: handle, weights, pads, frames, wood, and a warm wall. */
export function wearFresh() { Object.assign(palettes.day, fresh); wardrobe.things = ['#f3efe2', '#1f6a57', '#7cc4a8', '#a5dcc1', '#e5bf85', '#fff0d2'].map(hex); }
/** The key to the red and blue muscles. */
export const key = { row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 }, column: { gap: 4 }, one: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }, dot: { width: 10, height: 10, borderRadius: 5 } } as const;
/** Over the top of a close-up, and how far past the clock it goes. */
export const fade = { box: { position: 'absolute', top: 0, left: 0, right: 0 }, past: 26 } as const;
