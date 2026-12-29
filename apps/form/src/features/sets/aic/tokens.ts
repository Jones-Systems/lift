// The look of the ten takes: Open Mat's own type, spacing and controls, with one accent and quiet neutrals per style.
// Every visual value of this folder lives here.
import { tokens as app } from '../../../variants/a/tokens';

export type StyleId = 'standard' | 'refined' | 'clinical';
export type Role = 'title' | 'section' | 'lead' | 'body' | 'strong' | 'button' | 'small' | 'tab' | 'stat' | 'timer';

export type Skin = Readonly<{
  paper: string; panel: string; quiet: string; deep: string; ink: string; soft: string; accent: string; down: string; onAccent: string;
  tint: string; edge: string; mark: string; cover: string; error: string;
}>;

/** Paper is the phone. `quiet` is one calm full-screen tone for the moment something would leave it. */
export const skins: Record<StyleId, Skin> = {
  standard: { paper: '#fcfbf7', panel: '#ffffff', quiet: '#e4ecee', deep: '#d0dde0', ink: '#193d38', soft: '#48645d', accent: '#0b6957', down: '#084f42', onAccent: '#ffffff', tint: '#e6f1ec', edge: '#759087', mark: '#f6efdc', cover: '#48645d', error: '#a52e32' },
  refined: { paper: '#faf7f0', panel: '#fffdf9', quiet: '#eee9de', deep: '#ddd6c6', ink: '#26302e', soft: '#585c54', accent: '#22494a', down: '#173637', onAccent: '#ffffff', tint: '#e8ebe3', edge: '#8a8c80', mark: '#f1e8d2', cover: '#585c54', error: '#96323a' },
  clinical: { paper: '#f8fafc', panel: '#ffffff', quiet: '#e5edf3', deep: '#cbd9e4', ink: '#1c2e3d', soft: '#4b6072', accent: '#1f6390', down: '#174c70', onAccent: '#ffffff', tint: '#e2edf5', edge: '#7a8fa0', mark: '#eef0dd', cover: '#4b6072', error: '#a03238' },
};

type Face = Readonly<{ fontFamily: string; fontSize: number; lineHeight: number; letterSpacing?: number }>;
const { type } = app;
const face = (r: keyof typeof type, size?: number, line?: number): Face => ({ fontFamily: type[r].fontFamily, fontSize: size ?? type[r].fontSize, lineHeight: line ?? type[r].lineHeight, letterSpacing: type[r].letterSpacing });
const standard: Record<Role, Face> = {
  title: face('pageTitle'), section: face('sectionTitle'), lead: face('body', 22, 31), body: face('body'), strong: face('bodyStrong'), button: face('button'),
  small: face('meta', 16, 22), tab: face('tab'), stat: face('stat'), timer: face('stat', 72, 76),
};
const serif = (fontSize: number, lineHeight: number, family = 'Newsreader500'): Face => ({ fontFamily: family, fontSize, lineHeight, letterSpacing: -0.2 });
export const faces: Record<StyleId, Record<Role, Face>> = {
  standard,
  refined: { ...standard, title: serif(36, 41), section: serif(26, 32), lead: serif(25, 36, 'Newsreader400'), body: face('body', 18, 27), strong: face('bodyStrong', 18, 27), small: face('meta', 16, 24), stat: serif(64, 66, 'Newsreader400') },
  clinical: { ...standard, title: face('pageTitle', 28, 32), section: face('sectionTitle', 21, 26), lead: face('body', 20, 28), body: face('body', 16, 23), strong: face('bodyStrong', 16, 23) },
};
/** Titles stop growing here at large text, so one word still fits a line. */
export const MOST: Partial<Record<Role, number>> = { title: 1.35, section: 1.5, stat: 1.3, timer: 1.2, tab: 1.25, lead: 1.7 };

export const fonts = { Newsreader400: require('./assets/Newsreader400.ttf'), Newsreader500: require('./assets/Newsreader500.ttf') };

/** The phone a take is drawn on until the gallery has measured the real one. */
export const phone = { width: 402, height: 874 } as const;
export const CLEAR = '#00000000';
/** Where each crop of a photo starts, as a share of its height, and how much closer it comes. */
export const crops = { all: { top: 0, zoom: 1 }, upper: { top: 0.02, zoom: 1.7 }, legs: { top: 0.44, zoom: 1.75 } } as const;

export const sp = app.space;
export const rad = app.radius;
export const k = {
  gutter: app.layout.frame.gutter, target: app.layout.frame.minimumTarget, button: app.layout.button.minHeight, nav: app.layout.frame.navHeight, tab: app.layout.frame.tabHeight,
  pillW: 52, pillH: 30, icon: 24, iconSmall: 20, line: 1, thick: 2, widest: 440, tall: 800, safeTop: 62, safeTopLow: 16, safeBottom: 34, safeBottomLow: 8,
  roomy: 1.3, bubble: '86%', rise: 10, pressed: 0.72, faded: 0.55, show: 240, tone: 320, stagger: 70, settle: 60, perLine: 34, chipWide: 0.8,
  photoRatio: 0.75, cropTall: 0.82, thumb: 88, bigPhoto: 0.92, midPhoto: 0.78, lowPhoto: 0.6, copy: 0.68, lowCopy: 0.5, bar: 10, lane: 34, step: 52, meter: 6, dot: 8, half: '48%', third: '31%', clipW: 576, clipH: 400, lowClip: 0.72, coverRound: 0.32, repsFrom: 0.58, repStep: 50, repText: 26, playMs: 11000, readMs: 5200, readCalm: 600, frame: 40, trackW: 52, trackH: 32, knob: 28,
  holdS: 10, restS: 84, second: 1000, wordMs: 130, passes: 30, twoUp: '45%', big: 72, answer: 118,
} as const;
