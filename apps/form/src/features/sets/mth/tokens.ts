// Every colour, size and type style of the ten versions. Three skins of one app: the same shapes, controls and person, each
// with its own paper, ink and one accent.
import type { Look } from '../../../variants/d/body/looks';

export type SkinId = 'standard' | 'refined' | 'clinical';
type Face = readonly [size: number, line: number];
export type Role = 'huge' | 'title' | 'head' | 'number' | 'lead' | 'body' | 'strong' | 'small' | 'tag' | 'tab';
export type Skin = Readonly<{
  id: SkinId; paper: string; raised: string; quiet: string; deep: string; ink: string; soft: string; line: string;
  go: string; lip: string; onGo: string; tint: string; /** The one calm tone for a moment with a person. */ person: string; warn: string;
  display: string; text: string; semi: string; bold: string; radius: number; lipHigh: number; gutter: number;
  type: Readonly<Record<Role, Face>>;
}>;

const words = { text: 'AtkinsonNext400', semi: 'AtkinsonNext600', bold: 'AtkinsonNext700' } as const;
export const skins: Record<SkinId, Skin> = {
  standard: {
    id: 'standard', paper: '#fcfbf7', raised: '#ffffff', quiet: '#e4ecee', deep: '#cbd9dc', ink: '#193d38', soft: '#4c6a63', line: '#d5dfdf',
    go: '#0b6957', lip: '#074c3f', onGo: '#ffffff', tint: '#e8f1ec', person: '#dbe8e6', warn: '#f3e9dc', ...words, display: 'Bricolage700',
    radius: 26, lipHigh: 4, gutter: 22,
    type: { huge: [46, 50], title: [29, 34], head: [21, 27], number: [32, 36], lead: [19, 27], body: [17, 25], strong: [17, 24], small: [16, 22], tag: [14, 18], tab: [13, 16] },
  },
  refined: {
    id: 'refined', paper: '#faf7f1', raised: '#fffdf9', quiet: '#efebe1', deep: '#ddd6c7', ink: '#28302d', soft: '#5d615a', line: '#ddd7ca',
    go: '#24474a', lip: '#24474a', onGo: '#fffdf9', tint: '#e9ece5', person: '#e6ebe6', warn: '#f2e7d9', ...words, display: 'MthSerif500',
    radius: 24, lipHigh: 0, gutter: 26,
    type: { huge: [44, 50], title: [35, 41], head: [25, 32], number: [34, 40], lead: [23, 33], body: [19, 28], strong: [19, 27], small: [17, 24], tag: [15, 20], tab: [13, 16] },
  },
  clinical: {
    id: 'clinical', paper: '#f6f9fb', raised: '#ffffff', quiet: '#e5edf3', deep: '#cbd9e4', ink: '#1c3041', soft: '#4d6376', line: '#d3dfe8',
    go: '#1f5f8f', lip: '#1f5f8f', onGo: '#ffffff', tint: '#e1ecf5', person: '#dce8f1', warn: '#f2e9de', ...words, display: 'SchibstedGrotesk_600SemiBold',
    radius: 18, lipHigh: 0, gutter: 20,
    type: { huge: [44, 48], title: [25, 30], head: [19, 25], number: [28, 32], lead: [18, 25], body: [16, 23], strong: [16, 22], small: [16, 21], tag: [14, 18], tab: [13, 16] },
  },
};

/** The spacing step: `sp(4)` is 16 points. */
export const sp = (steps: number): number => steps * 4;
export const px = {
  target: 48, button: 54, small: 44, icon: 22, iconSmall: 18, round: 999, hair: 1, ring: 2, ringOut: 3, faded: 0.45, pressed: 0.7, wide: 430,
  statusHigh: 54, statusLow: 22, homeHigh: 28, homeLow: 10, island: 114, islandHigh: 33, islandTop: 11, homeBar: 128, homeBarHigh: 5, statusPad: 34, statusGap: 6, statusTop: 18,
  tabs: 60, tabPill: 52, tabPillHigh: 32, disc: 40, discSmall: 28, discBig: 64, appRadius: 0.3, switchWide: 50, switchHigh: 30, knob: 24, knobPad: 3,
  dot: 9, dotBig: 14, thumb: 60, thumbArt: 74, thumbSmall: 48, step: 46, field: 52, fieldMost: 120, sheetMost: '88%', scrim: 0.3, half: '50%', full: '100%', most: '86%', nearly: '96%', eighth: '12%', fifth: '20%', phoneWide: 402, phoneHigh: 874,
  tall: 780, hintLine: 22, roomy: 1.35, big: 1.6, enterBy: 14, enterMs: 260, repMs: 900, fadeMs: 160, sheetMs: 280, sheetFrom: 360, layerSheet: 10, layerChrome: 20, rail: 2, bar: 6,
  stageBig: 0.42, stageMid: 0.34, stageSmall: 0.24, stageLeast: 190, stageRoomy: 0.22, tabText: 1.2, day: 40, minute: 7.2, pager: 340, face: 96, corner: 26, cornerIn: 18, clip: 300, self: 104, playhead: 3, track: 4, column: 132, columnHead: 104, chart: 56,
} as const;
export const scrimColor = '#193d38';
export const black = '#101716';

/** The person's clothes and equipment: calm, the same in every skin. Only the room round them follows the skin. */
const person = {
  skin: '#c4957a', blush: '#bb866c', hair: '#4a403a', face: '#33292a', top: '#8fa39f', trim: '#869a96', shorts: '#3d5257', sock: '#e3e5e1', shoe: '#6f7d80', sole: '#e4e7e4',
  shadeTint: '#a3908c', shadow: '#33524f', shade: 0.22, steel: '#c3cccf', plate: '#3f5559', plateInner: '#8c9fa2', bench: '#4d6266',
} as const;
const cloth = ['#8fa39f', '#8fa39f', '#8fa39f'] as const;
export const lookFor = (skin: Skin, room: string): Look =>
  ({ ...person, sky: [room, room], disc: room, mat: skin.deep, matEdge: skin.line, main: cloth, help: cloth, halo: [room, room] });
/** The app's figure has a slightly large head, as the shader writes it. Here it gets a natural one. */
export const HEAD = { drawn: '1.120', natural: '1.030' } as const;
/** How the camera stands for the movement being taught: from the side, a little to the front, so the hinge reads. */
export const camera = { yaw: 1.18, side: 1.5, pitch: 0.1, zoom: 1, pace: 0.5, followMs: 160 } as const;
export const canvasCss = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', touchAction: 'pan-y' } as const;
