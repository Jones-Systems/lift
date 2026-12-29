// Colours, lettering and sizes for the ten takes, in three styles that are small shifts of the same light app. Nothing
// else in this folder names a colour.
import type { TextStyle } from 'react-native';

export type Style = 'standard' | 'refined' | 'clinical';
export type Kind = 'hero' | 'title' | 'number' | 'name' | 'strong' | 'body' | 'small' | 'button';
type Lettering = TextStyle & { fontSize: number; lineHeight: number; /** How far larger text may grow it. */ cap: number };

export type Look = {
  id: Style;
  paper: string; raise: string; ink: string; soft: string; mist: string; mistDeep: string;
  /** The one accent: it means “tap here”. */ act: string; actLip: string; onAct: string;
  /** One calm tone that may fill a screen for a single moment, and quiet words on it. */ calm: string; calmSoft: string;
  warn: string; warnMist: string;
  round: number; buttonRound: number; /** Room between things. */ gap: number; type: Record<Kind, Lettering>;
};

const TEXT = 'AtkinsonNext400', STRONG = 'AtkinsonNext600';
const reading = (up: number): Pick<Record<Kind, Lettering>, 'name' | 'strong' | 'body' | 'small' | 'button'> => ({
  name: { fontFamily: STRONG, fontSize: 20 + up, lineHeight: 26 + up, cap: 1.7 },
  strong: { fontFamily: STRONG, fontSize: 17 + up, lineHeight: 23 + up, cap: 1.94 },
  body: { fontFamily: TEXT, fontSize: 17 + up, lineHeight: 24 + up * 2, cap: 2 },
  small: { fontFamily: TEXT, fontSize: 16, lineHeight: 22, cap: 2 },
  button: { fontFamily: STRONG, fontSize: 18, lineHeight: 24, cap: 1.7 },
});

/** The normal Form app. */
const standard: Look = {
  id: 'standard', paper: '#fcfbf7', raise: '#ffffff', ink: '#193d38', soft: '#4d6762', mist: '#e4ecee', mistDeep: '#c9d6d8',
  act: '#0b6957', actLip: '#084f42', onAct: '#ffffff', calm: '#d3e2e3', calmSoft: '#3f5a55', warn: '#8f3d18', warnMist: '#f7ebe2',
  round: 24, buttonRound: 30, gap: 18,
  type: {
    ...reading(0),
    hero: { fontFamily: 'Bricolage700', fontSize: 38, lineHeight: 42, letterSpacing: -0.6, cap: 1.35 },
    title: { fontFamily: 'Bricolage700', fontSize: 31, lineHeight: 36, letterSpacing: -0.4, cap: 1.45 },
    number: { fontFamily: 'Bricolage700', fontSize: 56, lineHeight: 60, letterSpacing: -1, cap: 1.3 },
  },
};

/** The same app with a serif for titles, a little more room and one deeper green. */
const refined: Look = {
  id: 'refined', paper: '#faf7f0', raise: '#fffdf8', ink: '#24372f', soft: '#56655c', mist: '#eae9df', mistDeep: '#cfd0c1',
  act: '#2f5344', actLip: '#2f5344', onAct: '#fffdf8', calm: '#dde2d6', calmSoft: '#4a5a50', warn: '#87391d', warnMist: '#f5e8dd',
  round: 24, buttonRound: 30, gap: 22,
  type: {
    ...reading(1),
    hero: { fontFamily: 'AsiNewsreader500', fontSize: 40, lineHeight: 45, letterSpacing: -0.5, cap: 1.35 },
    title: { fontFamily: 'AsiNewsreader500', fontSize: 33, lineHeight: 39, letterSpacing: -0.3, cap: 1.45 },
    number: { fontFamily: 'AsiNewsreader500', fontSize: 58, lineHeight: 62, letterSpacing: -0.5, cap: 1.25 },
  },
};

/** The same app in cool white and steel blue, a little denser, with the number first. */
const clinical: Look = {
  id: 'clinical', paper: '#f7fafc', raise: '#ffffff', ink: '#1d3344', soft: '#4f6475', mist: '#e5edf3', mistDeep: '#c3d1dc',
  act: '#2a628f', actLip: '#2a628f', onAct: '#ffffff', calm: '#d6e3ed', calmSoft: '#405667', warn: '#933e1a', warnMist: '#f8ebe2',
  round: 22, buttonRound: 28, gap: 14,
  type: {
    ...reading(0),
    hero: { fontFamily: 'Bricolage700', fontSize: 32, lineHeight: 37, letterSpacing: -0.5, cap: 1.4 },
    title: { fontFamily: 'Bricolage700', fontSize: 27, lineHeight: 32, letterSpacing: -0.4, cap: 1.5 },
    number: { fontFamily: 'Bricolage700', fontSize: 68, lineHeight: 70, letterSpacing: -2, cap: 1.25 },
  },
};

export const LOOKS: Record<Style, Look> = { standard, refined, clinical };
/** Versions 1 to 4 are standard, 5 to 7 refined, 8 to 10 clinical. */
export const styleOf = (version: number): Style => (version <= 4 ? 'standard' : version <= 7 ? 'refined' : 'clinical');

export const size = { gutter: 24, target: 48, button: 56 } as const;
/** The stand-in for a sheet that iOS or Google draws. Neutral on purpose: it is not Form's. */
export const system = { sheet: '#f2f2f4', ink: '#1b1b1d', soft: '#5c5c61', act: '#0a5cc2', shade: '#00000059', card: '#ffffff', key: '#d5d7dc' } as const;

/** The person’s clothes and the plain tone behind them, for the one take that shows a movement. */
export const person = {
  sky: ['#dfe9ea', '#cddcdd'], disc: '#cddcdd', mat: '#cddcdd', matEdge: '#cddcdd',
  main: ['#0b6957', '#0b6957', '#0b6957'], help: ['#0b6957', '#0b6957', '#0b6957'], halo: ['#0b6957', '#0b6957'],
  skin: '#c79678', blush: '#c08c70', hair: '#716b66', face: '#3a302c', top: '#5f7f7a', trim: '#547370', shorts: '#38514f', sock: '#c3ccca', shoe: '#eceae2', sole: '#b9c2be',
  shadeTint: '#8d8f94', shadow: '#35504c', shade: 0.4, steel: '#c3cdca', plate: '#5d7470', plateInner: '#8ba19c', bench: '#5d7470',
} as const;
