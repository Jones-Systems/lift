// Every visual value of the movement library. Type, spacing and control sizes are the app's own (features/shared/tokens).
// Colors come from a `Look`, so the app can change them while it runs.
import type { Family } from './contract';
import { t } from '../features/shared/tokens';

export type Look = {
  page: string; ink: string; soft: string; line: string; /** Behind a control that is not chosen. */ quiet: string;
  action: string; onAction: string; /** A muscle at work. */ heat: string; heatText: string; scrim: string;
  /** One quiet color for each body part. It always comes with that part's shape and its name in words. */ areas: Record<Family, string>;
};
export const light: Look = {
  page: '#FFFFFF', ink: '#1B2F2C', soft: '#51645F', line: '#DFE6E3', quiet: '#EFF4F2', action: '#14614F', onAction: '#FFFFFF',
  heat: '#C4512F', heatText: '#A23D1F', scrim: '#1B2F2C66',
  areas: { legs: '#EEDDAE', hips: '#EBC8AE', chest: '#DECFE2', back: '#BFDDDE', arms: '#C3D1E9', middle: '#CBDEBD' },
};

/** Shapes in a 100 by 100 box. Plain outlines that stay easy to tell apart when they are very small. */
export const shapes: Record<Family, string> = {
  legs: 'M6 96V50A44 44 0 0 1 94 50V96A2 2 0 0 1 92 98H8A2 2 0 0 1 6 96Z',
  hips: 'M50 3A47 47 0 1 1 50 97A47 47 0 1 1 50 3Z',
  chest: 'M5 12Q5 5 12 5H88Q95 5 95 12V46C95 72 76 88 50 97C24 88 5 72 5 46Z',
  back: 'M5 42Q5 5 42 5H88Q95 5 95 12V58Q95 95 58 95H12Q5 95 5 88Z',
  arms: 'M5 31A26 26 0 0 1 31 5H69A26 26 0 0 1 86 50A26 26 0 0 1 69 95H31A26 26 0 0 1 14 50A26 26 0 0 1 5 31Z',
  middle: 'M3 82V76A47 47 0 0 1 97 76V82A9 9 0 0 1 88 91H12A9 9 0 0 1 3 82Z',
};
export const box = 100;

export const k = {
  gutter: 20, gap: 12, target: 44, control: 46, button: 54, radius: 23, field: 16, panel: 24, sheetTop: 28,
  icon: 20, iconSmall: 16, stroke: 2, hair: 1, pressed: 0.96, faded: 0.5,
  areaMark: 38, mark: 18, rowArt: 64, rowMark: 60, stepArt: 60, tileLift: 6, badge: 30,
  barWide: 4, barGap: 2, barLow: 5, barStep: 3, toggle: 92, number: 28, lineWide: 2, dot: 14,
  hero: 0.4, heroLeast: 250, heroMost: 400, works: 250, picker: 0.46, sheet: 0.86, shape: 0.94,
  /** Below this width the longer hints do not fit. */ narrow: 360,
  /** From this text size up, things that sit side by side go under each other. */ roomy: 1.35,
  /** Type inside fixed shapes grows only this far. */ tight: 1.4, sheetMs: 220, /** Longest wait for a measurement, in milliseconds. */ patience: 120,
} as const;
export const space = t.space;
/** The search field draws its own edge while someone types, so a browser's square one is left out. */
export const noRing = { outlineStyle: 'none' } as object;
