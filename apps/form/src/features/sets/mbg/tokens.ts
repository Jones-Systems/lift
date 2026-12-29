// Every colour, size and type style of the ten versions. Three skins of one app: the same shapes and the same person, with
// their own paper, ink and one deep colour each.
import type { Look } from '../../../variants/d/body/looks';

export type SkinId = 'standard' | 'refined' | 'clinical';
type Face = readonly [size: number, line: number];
export type Skin = Readonly<{
  id: SkinId; paper: string; raised: string; quiet: string; deep: string; ink: string; soft: string; line: string; faint: string;
  go: string; goLip: string; onGo: string; tint: string; clear: string;
  title: string; text: string; strong: string; bold: string; radius: number; lip: number;
  type: Readonly<{ huge: Face; number: Face; title: Face; head: Face; body: Face; small: Face; tab: Face }>;
}>;

const atkinson = { text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700', clear: 'transparent' } as const;
export const skins: Record<SkinId, Skin> = {
  standard: {
    id: 'standard', paper: '#fcfbf7', raised: '#ffffff', quiet: '#e4ecee', deep: '#cfdcdf', ink: '#193d38', soft: '#4c6a63', line: '#d3dddc', faint: '#a9bbb9',
    go: '#0b6957', goLip: '#074c3f', onGo: '#ffffff', tint: '#e9f1ec', ...atkinson, title: 'Bricolage700', radius: 28, lip: 4,
    type: { huge: [68, 72], number: [34, 38], title: [29, 34], head: [21, 27], body: [17, 24], small: [16, 22], tab: [13, 16] },
  },
  refined: {
    id: 'refined', paper: '#faf7f0', raised: '#fffdf8', quiet: '#efeadf', deep: '#ddd5c5', ink: '#2a2f2b', soft: '#5f6058', line: '#ddd6c8', faint: '#b7b0a0',
    go: '#21483f', goLip: '#21483f', onGo: '#fffdf8', tint: '#e9ebe2', ...atkinson, title: 'MbgSerif', radius: 24, lip: 0,
    type: { huge: [76, 82], number: [38, 44], title: [35, 41], head: [25, 32], body: [19, 28], small: [17, 24], tab: [13, 16] },
  },
  clinical: {
    id: 'clinical', paper: '#f7fafc', raised: '#ffffff', quiet: '#e5edf3', deep: '#cddbe6', ink: '#1c3041', soft: '#4d6376', line: '#d0dde7', faint: '#9fb4c5',
    go: '#1f5f8f', goLip: '#1f5f8f', onGo: '#ffffff', tint: '#e2edf6', ...atkinson, title: 'SchibstedGrotesk_600SemiBold', radius: 20, lip: 0,
    type: { huge: [60, 64], number: [30, 34], title: [25, 30], head: [19, 24], body: [16, 22], small: [16, 21], tab: [13, 16] },
  },
};

/** The spacing step: `sp(4)` is 16 points. */
export const sp = (steps: number): number => steps * 4;
export const px = {
  phoneWide: 402, phoneHigh: 874, gutter: 22, top: 58, bottom: 30, target: 44, button: 54, small: 46, step: 48, icon: 22, iconSmall: 18, round: 999, hair: 1, rule: 2, ring: 2.5, faded: 0.4, gone: 0.34, pressed: 0.7, half: '50%', full: '100%',
  dot: 10, tab: 62, wide: 430, lane: 46, handle: 34, knob: 28, switch: 52, switchHigh: 32, dock: 196, hill: 30, clip: 0, tabTop: 6, stop: 16, stopSmall: 12, track: 3, number: 58,
  thumb: 60, thumbWide: 74, art: 118, sheetMost: '86%', scrim: 0.32, riseBy: 12, riseMs: 260, sheetMs: 280, sheetFrom: 420, tight: 700, roomy: 1.35, big: 1.5, mid: 1.25,
} as const;

/** The person's clothes and equipment: calm, the same in every skin. Only the room round them follows the skin. */
const person = {
  skin: '#c4957a', blush: '#bb866c', hair: '#3f342f', face: '#33292a', top: '#c9cec8', trim: '#b9c0ba', shorts: '#43575c', sock: '#e3e5e1', shoe: '#7f8c90', sole: '#e9ebe8', shadeTint: '#a3908c', shadow: '#193d38', shade: 0.24,
  steel: '#c3cccf', plate: '#3d5357', plateInner: '#8c9fa2', bench: '#4d6266',
} as const;
const cloth = ['#c9cec8', '#c9cec8', '#c9cec8'] as const;
export const lookFor = (skin: Skin): Look => ({ ...person, sky: [skin.quiet, skin.quiet], disc: skin.quiet, mat: skin.deep, matEdge: skin.faint, main: cloth, help: cloth, halo: [skin.quiet, skin.quiet] });
/** The app's figure has a slightly large head, as the shader writes it. Here it gets a natural one. */
export const HEAD = { drawn: '1.120', natural: '1.030' } as const;
