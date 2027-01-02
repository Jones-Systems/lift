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
export const wheelRow = 44;
/** The one number control, kept small. The wheel shows three numbers and lies over what is below it. */
export const amount = {
  box: { alignItems: 'center', zIndex: 5 }, row: { flexDirection: 'row', alignItems: 'center', gap: 8 }, step: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' }, off: { opacity: 0.35 },
  middle: { minWidth: 76, minHeight: 48, alignItems: 'center', justifyContent: 'center' }, type: { width: 76, height: 48, borderRadius: 14, borderWidth: 2, textAlign: 'center', fontSize: 24, fontWeight: '600' },
  wheel: { position: 'absolute', top: '100%', width: 96, height: 132, marginTop: 4, borderRadius: 20, borderWidth: 1.5, overflow: 'hidden', zIndex: 6 }, band: { position: 'absolute', top: 44, left: 6, right: 6, height: 44, borderRadius: 12 }, ends: { paddingVertical: 44 }, wheelRow: { height: 44, alignItems: 'center', justifyContent: 'center' },
} as const;
