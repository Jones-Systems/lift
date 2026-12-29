// The looks of the paywall set. All three are the Form app: its titles, pill buttons, white panels and paper. Refined and
// clinical only shift the type, the spacing and the one accent. Every colour, size and corner of the ten versions is here.
/** The spacing unit: every gap and inset is a multiple of it. */
export const u = 4;

export type StyleId = 'standard' | 'refined' | 'clinical';
export type Look = {
  id: StyleId; paper: string; surface: string;
  /** The quiet second colour of panels that are not white. */ quiet: string; ink: string; soft: string; line: string;
  /** The one accent, the ink that sits on it, and its pale wash. */ accent: string; onAccent: string; wash: string;
  /** Something needs attention. Never used for pressure. */ alert: string; alertWash: string;
  title: string; text: string; strong: string; number: string;
  size: { display: number; title: number; head: number; body: number; small: number };
  /** Line height as a share of the size. */ tall: { display: number; title: number; body: number };
  tight: number; corner: { button: number; panel: number; chip: number }; gutter: number;
};

export const LOOKS: Record<StyleId, Look> = {
  standard: {
    id: 'standard', paper: '#fcfbf7', surface: '#ffffff', quiet: '#e4ecee', ink: '#193d38', soft: '#4a655f', line: '#d3dfdc',
    accent: '#0b6957', onAccent: '#ffffff', wash: '#e3efe9', alert: '#8a3d1e', alertWash: '#f7ebe3',
    title: 'Bricolage700', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', number: 'Bricolage700',
    size: { display: 44, title: 32, head: 21, body: 17, small: 16 }, tall: { display: 1.06, title: 1.13, body: 1.4 }, tight: -0.4, corner: { button: 28, panel: 26, chip: 22 }, gutter: 22,
  },
  refined: {
    id: 'refined', paper: '#faf7f0', surface: '#fffdf9', quiet: '#eeeadf', ink: '#24332f', soft: '#58635d', line: '#ddd7c9',
    accent: '#28493f', onAccent: '#fffdf9', wash: '#e6e9de', alert: '#7d3b16', alertWash: '#f5e8da',
    title: 'Newsreader500', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', number: 'Newsreader500',
    size: { display: 42, title: 34, head: 23, body: 18, small: 16 }, tall: { display: 1.15, title: 1.15, body: 1.48 }, tight: -0.3, corner: { button: 28, panel: 22, chip: 22 }, gutter: 26,
  },
  clinical: {
    id: 'clinical', paper: '#f6f9fb', surface: '#ffffff', quiet: '#e6edf3', ink: '#17303f', soft: '#4c6273', line: '#d0dce5',
    accent: '#1f6391', onAccent: '#ffffff', wash: '#e0ecf4', alert: '#87401d', alertWash: '#f6ebe5',
    title: 'Bricolage700', text: 'AtkinsonNext400', strong: 'AtkinsonNext600', number: 'Bricolage700',
    size: { display: 46, title: 28, head: 19, body: 16, small: 16 }, tall: { display: 1.03, title: 1.14, body: 1.4 }, tight: -0.5, corner: { button: 28, panel: 22, chip: 20 }, gutter: 20,
  },
};

/** The App Store sheet is Apple's, so it looks the same in every version and like none of them. */
export const appleSheet = { paper: '#f2f2f7', surface: '#ffffff', ink: '#111114', soft: '#5b5b60', line: '#d8d8dd', action: '#0a5fd6', corner: 14 } as const;
export const SCRIM = 'rgba(20,40,38,0.36)';
export const LIFT = '0 1px 2px rgba(25,61,56,0.05), 0 8px 24px rgba(25,61,56,0.07)';

/** Clothes and light for the 3D person: everyday training clothes in quiet colours, no props, nothing behind them. */
export const person = {
  skin: '#c4977a', hair: '#463c36', face: '#2b2624', top: '#6b8a88', trim: '#638180', shorts: '#3b5054', sock: '#e4e7e4', shoe: '#5a686a', sole: '#d3d9d7',
  shadeTint: '#94908b', shadow: '#36524f', shade: 0.24, mat: '#cfdcdb', matEdge: '#bccccb', steel: '#ccd3d5', plate: '#465c61', plateInner: '#5b7175', bench: '#465c61',
  main: ['#8db3a8', '#4b9383', '#0b6957'], help: ['#afc5c4', '#8fb0b0', '#75a0a1'],
} as const;

/** Fonts and sizes that are the same in every look: button words, tab words, the wordmark and the written letter. */
export const FONT = { button: 'AtkinsonNext700', tab: 'AtkinsonNext600', mark: 'Bricolage700', letter: 'Newsreader400', letterStrong: 'Newsreader500' } as const;
export const MARK = { size: 25, tall: 30 } as const;
export const BUBBLE = { mine: '84%', theirs: '96%' } as const;
export const TARGET = 48;
export const MAX_WIDTH = 480;
export const TAB_TEXT = 12;
export const HAIR = 1;
export const RING = 2;
export const FADED = 0.45;
export const ROUND = 999;
/** Layers: the page, what is pinned over it, sheets, and the phone's own bar. */
export const layer = { dock: 2, sheet: 10, chrome: 20 } as const;
