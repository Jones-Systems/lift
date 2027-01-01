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
  aqua: '#ddf3f5', aquaDeep: '#d3f1f2', sun: '#fff3d6', glow: '#ffe7b3', leaf: '#e6f1ec', leafPale: '#f2f8f5', sand: '#f5f2ea', paper: '#fcfbf7', white: '#ffffff',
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
export const mark = { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 10 } as const;
export const markSpot = { top: 44 } as const;
