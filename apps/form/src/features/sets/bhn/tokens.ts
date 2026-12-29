// The look of the ten versions. Standard is the app as it is (Open Mat's own type, green and paper). Refined and clinical
// are small shifts of it: type, spacing and one accent. Every visual value of the set lives here.
import { tokens as openMat } from '../../../variants/a/tokens';

export type Role = 'title' | 'head' | 'body' | 'strong' | 'small' | 'button' | 'num' | 'numM' | 'numS' | 'tab';
type Type = { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing: number };
const type = (fontFamily: string, fontSize: number, lineHeight: number, letterSpacing = 0): Type => ({ fontFamily, fontSize, lineHeight, letterSpacing });

export type Skin = {
  id: 'standard' | 'refined' | 'clinical';
  paper: string; panel: string; quiet: string; ink: string; soft: string; accent: string; pressed: string; onAccent: string; line: string; edge: string; band: string;
  gutter: number; gap: number; radius: number; button: number; type: Record<Role, Type>;
};

const B = 'Bricolage700', A4 = 'AtkinsonNext400', A6 = 'AtkinsonNext600', A7 = 'AtkinsonNext700';

export const skins: Record<Skin['id'], Skin> = {
  standard: {
    id: 'standard', paper: '#fcfbf7', panel: '#ffffff', quiet: '#e4ecee', ink: '#193d38', soft: '#506d65', accent: '#0b6957', pressed: '#084f42', onAccent: '#ffffff',
    line: '#e2e6e0', edge: '#759087', band: '#cfe3dc', gutter: 24, gap: 16, radius: 28, button: 58,
    type: { title: type(B, 34, 38, -0.4), head: type(B, 24, 29, -0.2), body: type(A4, 17, 24), strong: type(A6, 17, 24), small: type(A4, 16, 22), button: type(A7, 18, 24), num: type(B, 56, 60, -1), numM: type(A7, 32, 38), numS: type(A7, 21, 26), tab: type(A6, 11, 14) },
  },
  refined: {
    id: 'refined', paper: '#faf6ee', panel: '#fffdf8', quiet: '#eee8db', ink: '#26343a', soft: '#5b6568', accent: '#23505c', pressed: '#193b44', onAccent: '#ffffff',
    line: '#e5dece', edge: '#8a8f88', band: '#d9e2df', gutter: 28, gap: 20, radius: 24, button: 60,
    type: { title: type('Newsreader500', 38, 44, -0.4), head: type('Newsreader500', 27, 34, -0.2), body: type(A4, 19, 28), strong: type(A6, 19, 28), small: type(A4, 17, 24), button: type(A6, 19, 26), num: type('Newsreader400', 64, 70, -1), numM: type('Newsreader500', 36, 42), numS: type('Newsreader500', 25, 32), tab: type(A6, 11, 14) },
  },
  clinical: {
    id: 'clinical', paper: '#f7fafc', panel: '#ffffff', quiet: '#e5edf3', ink: '#1c3242', soft: '#51687a', accent: '#23638f', pressed: '#1a4c6e', onAccent: '#ffffff',
    line: '#dbe5ec', edge: '#7890a1', band: '#cfe0ec', gutter: 20, gap: 12, radius: 20, button: 54,
    type: { title: type(A7, 28, 34, -0.3), head: type(A7, 20, 26), body: type(A4, 16, 22), strong: type(A6, 16, 22), small: type(A4, 16, 21), button: type(A7, 17, 22), num: type(A7, 60, 64, -1.5), numM: type(A7, 30, 36, -0.4), numS: type(A7, 20, 25), tab: type(A6, 11, 14) },
  },
};

export const k = {
  target: 48, icon: 22, iconBig: 24, iconSmall: 18, stroke: 1.5, hair: 1, pill: 999, tabs: 62, tabPill: 56, tabPillHigh: 32, homeWide: 144, homeHigh: 5,
  safeTop: openMat.layout.viewport.safeTop, safeBottom: openMat.layout.viewport.safeBottom, shortTop: 14, shortBottom: 10, short: 740,
  island: [125, 36, 11], status: 40, faded: 0.42, rise: 10, moveMs: 260, fadeMs: 160, large: 1.35, numberCap: 1.5, tabCap: 1.2,
  key: 58, keyShort: 46, dot: 12, field: 88, screen: '#dfe6dd', screenInk: '#232b28', desk: '#d8dcd6', cuff: '#f3f4f1', cuffLine: '#b9c0ba', paperLine: '#d9d6cc', clear: '#00000000',
  shadow: '0 6px 24px #193d3814', lcd: 'BarlowSemiCondensed700',
} as const;
