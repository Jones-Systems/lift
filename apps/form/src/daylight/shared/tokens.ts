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
/** The same colors with more life in them, for a version that asks for it (`rich: true`): every quiet tone leans green, aqua or warm, and none of them is gray. */
export const rich = {
  palette: {
    page: '#fffcf4', panel: '#ffffff', ink: '#0f3f36', soft: '#3a685b', line: '#c6e6d8', quiet: '#dcf3e7', quietDown: '#c2e8d6', chosen: '#bdeef0', off: '#5b9f8a',
    action: '#06705a', actionDown: '#045745', onAction: '#ffffff', stage: '#c9f0f2', stageDeep: '#8fd3bf', care: '#855000', careSoft: '#ffe9b5', stop: '#a52e32', stopSoft: '#ffe9e4', scrim: '#0f3f3673',
  } satisfies Palette,
  wash: { aqua: '#cdf1f3', aquaDeep: '#b2e9ee', sun: '#fff0c4', glow: '#ffe09a', butter: '#fff0c4', butterDeep: '#ffe09a', leaf: '#d9f4df', leafDeep: '#b3e6ca', sandDeep: '#ffdac0', leafPale: '#ebf9f1', sand: '#fff3e0', paper: '#fffcf4', white: '#ffffff' } satisfies Record<Wash, string>,
  chart: { bar: '#2c9479', now: '#0f3f36', rail: '#6fbfa9' },
  cloth: { moss: '#2f6b5c', shoe: '#2a6f60', mat: '#58b394' },
} as const;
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
  steel: '#dcf5ee', plate: '#175245', pad: '#6fc4a9', frame: '#86cdb8', wood: '#e6c98f', wall: '#c2efe2',
} as const;
/** The person of Open Mat 3D: his own skin, hair and face, in calmer clothes. */
export const him = {
  skin: '#d99a78', blush: '#e8826a', hair: '#3b2a2c', face: '#2b2326', shade: '#b98a93', rim: '#e6fafa',
  top: '#ffdf8f', trim: '#fffaf0', shorts: '#1c7c68', sock: '#fffaf0', shoe: '#0f5f4f', sole: '#fffaf0',
} as const;
/** The muscles a movement is mostly for, in red, and the ones that help, in blue. On the 3D person they always look like this. */
export const working = { main: ['#ff6a5f', '#e02a26', '#98000b'], help: ['#5e9ef8', '#2f7be0', '#09489c'] } as const;
/** Sizes of the muscle names beside a large person. */
export const names = { comes: 220, waits: 560, mark: { width: 10, height: 10, borderRadius: 5 }, tick: 50, tagRoom: 12, tagHigh: 34, tagRise: 44, tagFoot: 126, tagJump: 70, dot: 5, lead: 2, swipe: 30, tag: { height: 34, borderRadius: 17 } } as const;
