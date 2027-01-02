// The Daylight colors: white and warm paper, deep green, and a few soft tones. The only colors the five versions use.
import type { Palette } from '../../whole/look';

export const daylight: Palette = {
  page: '#fcfbf7', panel: '#ffffff', ink: '#193d38', soft: '#506d65', line: '#d5e3de',
  quiet: '#ebf1ee', quietDown: '#d5e3de', chosen: '#d3f1f2',
  action: '#0b6957', actionDown: '#084f42', onAction: '#ffffff',
  stage: '#ddf3f5', stageDeep: '#75908755',
  care: '#795013', careSoft: '#fff1cf', stop: '#a52e32', stopSoft: '#fff0ee', scrim: '#193d3873',
};
/** The soft tones that support white and green. Each is light enough for ink on top. */
export const wash = {
  aqua: '#ddf3f5', aquaDeep: '#d3f1f2', sun: '#fff3d6', glow: '#ffe7b3', butter: '#fff3d6', butterDeep: '#ffe7b3', leaf: '#e6f1ec', leafDeep: '#cfe6dc', sandDeep: '#ece5d3', leafPale: '#f2f8f5', sand: '#f5f2ea', paper: '#fcfbf7', white: '#ffffff',
} as const;
export type Wash = keyof typeof wash;
export const chart = { bar: '#477c6b', now: '#193d38', rail: '#759087' } as const;
/** Soft shadows, from barely there to lifted. */
export const lift = {
  low: { shadowColor: '#193d38', shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  mid: { shadowColor: '#193d38', shadowOpacity: 0.1, shadowRadius: 28, shadowOffset: { width: 0, height: 10 } },
  high: { shadowColor: '#193d38', shadowOpacity: 0.15, shadowRadius: 48, shadowOffset: { width: 0, height: 22 } },
} as const;
export const round = { small: 12, day: 16, field: 20, chip: 22, button: 28, card: 28, sheet: 32, stage: 40 } as const;
/** What the 3D people wear and stand on: whites, greens and the soft tones, a shade deeper so cloth keeps its folds in the light. */
export const cloth = {
  white: '#f4f2ea', mist: '#cfe6df', leaf: '#8fc2b0', butter: '#f0dfae', fern: '#3f8f7b', sky: '#bfe0e4', pine: '#35675d', moss: '#4b605c', oat: '#d8cfb8', chalk: '#e6e1d2', shoe: '#3b5f58', mat: '#6fae9a',
  steel: '#e4e9e7', plate: '#23514a', pad: '#8fb8ab', frame: '#b9c9c3', wood: '#d9c7a2', wall: '#e3eeea',
} as const;
/** A muscle at work. Warm, so it stands out on every one of those clothes. */
export const working = '#e88a44';
/** Sizes of the muscle names beside a large person. */
export const names = { tick: 50, tagRoom: 12, tagHigh: 34, tagRise: 44, tagFoot: 126, tagJump: 70, dot: 5, lead: 2, swipe: 30, tag: { height: 34, borderRadius: 17 } } as const;
