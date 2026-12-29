// The three looks of this set. All are the Form app: its type, pill buttons, paper and white. Refined and clinical only shift
// the title face, the spacing and the one accent. Every colour and size of the ten versions is here.
/** The spacing grid: four points. */
export const sp = (n: number): number => n * 4;

export type LookId = 'standard' | 'refined' | 'clinical';
type Size = readonly [size: number, line: number, most: number];
export type Look = Readonly<{
  id: LookId; paper: string; surface: string; quiet: string; ink: string; soft: string; line: string; accent: string; lip: string; onAccent: string; wash: string; alert: string; alertWash: string;
  title: string; number: string; gutter: number; corner: number; lipHigh: number;
  type: Readonly<Record<'cue' | 'title' | 'head' | 'body' | 'strong' | 'small' | 'label' | 'num' | 'tab', Size>>;
}>;
export const LOOKS: Readonly<Record<LookId, Look>> = {
  standard: {
    id: 'standard', paper: '#fcfbf7', surface: '#ffffff', quiet: '#e4ecee', ink: '#193d38', soft: '#48635f', line: '#d5dfde', accent: '#0b6957', lip: '#084f42', onAccent: '#ffffff', wash: '#e2efe9', alert: '#8a3d1e', alertWash: '#f7ebe3',
    title: 'Bricolage700', number: 'AtkinsonNext700', gutter: 22, corner: 26, lipHigh: 4,
    type: { cue: [38, 42, 1.5], title: [30, 35, 1.5], head: [20, 26, 1.6], body: [17, 24, 2.35], strong: [17, 23, 2.35], small: [16, 22, 2.35], label: [16, 21, 1.7], num: [32, 38, 1.3], tab: [12, 15, 1] },
  },
  refined: {
    id: 'refined', paper: '#faf7f0', surface: '#fffdf9', quiet: '#eeeadf', ink: '#24332f', soft: '#57625c', line: '#ddd7c9', accent: '#28493f', lip: '#28493f', onAccent: '#fffdf9', wash: '#e6e9de', alert: '#7d3b16', alertWash: '#f5e8da',
    title: 'Newsreader500', number: 'Newsreader500', gutter: 26, corner: 24, lipHigh: 0,
    type: { cue: [40, 47, 1.5], title: [33, 40, 1.5], head: [22, 29, 1.6], body: [18, 27, 2.35], strong: [18, 25, 2.35], small: [16, 23, 2.35], label: [17, 23, 1.7], num: [34, 40, 1.3], tab: [12, 15, 1] },
  },
  clinical: {
    id: 'clinical', paper: '#f6f9fb', surface: '#ffffff', quiet: '#e6edf3', ink: '#17303f', soft: '#4b6070', line: '#d0dce5', accent: '#1f6391', lip: '#1f6391', onAccent: '#ffffff', wash: '#deeaf3', alert: '#87401d', alertWash: '#f6ebe5',
    title: 'Bricolage700', number: 'AtkinsonNext700', gutter: 20, corner: 20, lipHigh: 0,
    type: { cue: [32, 37, 1.5], title: [26, 31, 1.5], head: [18, 23, 1.6], body: [16, 22, 2.35], strong: [16, 22, 2.35], small: [16, 21, 2.35], label: [16, 20, 1.7], num: [30, 34, 1.3], tab: [12, 15, 1] },
  },
};
export const face = { text: 'AtkinsonNext400', strong: 'AtkinsonNext600', bold: 'AtkinsonNext700', serif: 'Newsreader400' } as const;

/** Clothes and light for the 3D person: everyday training clothes in quiet colours, nothing behind them. */
export const person = {
  skin: '#c4967a', hair: '#463c36', face: '#2b2624', top: '#6d8c88', trim: '#64827e', shorts: '#3b5054', sock: '#e4e7e4', shoe: '#5c6b6c', sole: '#d3d9d7',
  shadeTint: '#94908b', shadow: '#36524f', shade: 0.24, mat: '#cbd9da', matEdge: '#b8c8c8', steel: '#ccd3d5', plate: '#465c61', plateInner: '#5b7175', bench: '#465c61',
  main: ['#8db3a8', '#4b9383', '#0b6957'], help: ['#afc5c4', '#8fb0b0', '#75a0a1'],
} as const;

export const z = {
  phone: 402, phoneHigh: 874, short: 740, largeFrom: 1.3, statusHigh: 50, statusSmall: 22, homeHigh: 26, homeSmall: 8, homeBar: 134, homeBarHigh: 5,
  target: 48, button: 56, step: 48, chip: 46, round: 999, hair: 1, ring: 2, pressed: 0.72, faded: 0.42, tabs: 58, tabPill: 52, tabPillHigh: 30,
  icon: 20, iconBig: 24, iconSmall: 17, track: 52, trackHigh: 32, knob: 26, knobGap: 3, slider: 8, thumb: 30, sliderHigh: 48,
  quietLine: 4, dot: 8, hill: 26, stage: 262, stageLow: 196, stageSmall: 116, stageWide: 330, tight: -0.4, pad: 210, padSmall: 150, strip: 74, stripSmall: 56, cell: 44, moreCells: 36, field: 52, player: 64, dim: 0.5, scrim: 'rgba(20,40,38,0.34)', clear: 'transparent',
  /** Points of paper for one second of quiet, in the version that lays a set down the page. */ perSecond: 5, sheetMost: 0.9, nameWide: 124, restLine: 44, cardHalf: 0.485,
} as const;
/** Layers: the page, what is pinned over it, and a panel over both. */
export const layer = { dock: 2, player: 4, panel: 10 } as const;
export const ms = { arrive: 240, unplugAfter: 900 } as const;
