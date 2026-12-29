// Every visual value of the ten reading versions. Standard is the Form app as it is. Refined and clinical are small shifts of
// the same app: type, spacing, density and one accent.
import type { TextStyle } from 'react-native';
import type { Look as BodyLook } from '../../../variants/d/body/looks';

export type LookId = 'standard' | 'refined' | 'clinical';
export type Role = 'title' | 'number' | 'lead' | 'read' | 'head' | 'body' | 'strong' | 'note' | 'tab';
export type Color = 'paper' | 'ink' | 'soft' | 'accent' | 'accentDown' | 'onAccent' | 'quiet' | 'quietDown' | 'tint' | 'line' | 'calm' | 'clear' | 'faint' | 'alert';
export type Look = { id: LookId; color: Record<Color, string>; type: Record<Role, TextStyle & { fontSize: number; lineHeight: number }> };

const atkinson = {
  head: { fontFamily: 'AtkinsonNext600', fontSize: 20, lineHeight: 26 }, body: { fontFamily: 'AtkinsonNext400', fontSize: 17, lineHeight: 25 },
  strong: { fontFamily: 'AtkinsonNext600', fontSize: 17, lineHeight: 24 }, note: { fontFamily: 'AtkinsonNext400', fontSize: 16, lineHeight: 22 }, tab: { fontFamily: 'AtkinsonNext600', fontSize: 13, lineHeight: 16 },
} as const;

export const LOOKS: Record<LookId, Look> = {
  standard: {
    id: 'standard',
    color: { paper: '#fcfbf7', ink: '#193d38', soft: '#48655f', accent: '#0b6957', accentDown: '#085244', onAccent: '#fcfbf7', quiet: '#e4ecee', quietDown: '#d3dfe2', tint: '#d9ebe3', line: '#d8e0de', calm: '#dbe7e8', clear: '#00000000', faint: '#6f8782', alert: '#8f3d1f' },
    type: {
      title: { fontFamily: 'Bricolage700', fontSize: 33, lineHeight: 37, letterSpacing: -0.5 }, number: { fontFamily: 'Bricolage700', fontSize: 33, lineHeight: 38, letterSpacing: -0.5 },
      lead: { fontFamily: 'AtkinsonNext400', fontSize: 23, lineHeight: 32 }, read: { fontFamily: 'AtkinsonNext400', fontSize: 19, lineHeight: 29 }, ...atkinson,
    },
  },
  refined: {
    id: 'refined',
    color: { paper: '#faf6ee', ink: '#22352f', soft: '#56655d', accent: '#23514a', accentDown: '#183c37', onAccent: '#faf6ee', quiet: '#eee8db', quietDown: '#e2dac8', tint: '#e2e9df', line: '#e0d8c8', calm: '#ebe9dc', clear: '#00000000', faint: '#7f8a81', alert: '#874025' },
    type: {
      title: { fontFamily: 'Newsreader500', fontSize: 36, lineHeight: 42, letterSpacing: -0.4 }, number: { fontFamily: 'Newsreader500', fontSize: 36, lineHeight: 42 },
      lead: { fontFamily: 'Newsreader400', fontSize: 27, lineHeight: 38 }, read: { fontFamily: 'Newsreader400', fontSize: 21, lineHeight: 33 }, ...atkinson,
      body: { fontFamily: 'AtkinsonNext400', fontSize: 18, lineHeight: 27 },
    },
  },
  clinical: {
    id: 'clinical',
    color: { paper: '#f8fafc', ink: '#1c2f40', soft: '#4a6073', accent: '#1f5f93', accentDown: '#174a74', onAccent: '#f8fafc', quiet: '#e7eef4', quietDown: '#d6e2ec', tint: '#dceaf5', line: '#d7e1ea', calm: '#e3ecf3', clear: '#00000000', faint: '#71869a', alert: '#8f3d1f' },
    type: {
      title: { fontFamily: 'Bricolage700', fontSize: 29, lineHeight: 34, letterSpacing: -0.4 }, number: { fontFamily: 'AtkinsonNext700', fontSize: 32, lineHeight: 36 },
      lead: { fontFamily: 'AtkinsonNext400', fontSize: 21, lineHeight: 31 }, read: { fontFamily: 'AtkinsonNext400', fontSize: 18, lineHeight: 28 }, ...atkinson,
    },
  },
};
/** How far each role grows with the reader's text size. */
export const MOST: Record<Role, number> = { title: 1.45, number: 1.5, lead: 1.7, read: 2.1, head: 1.9, body: 2.35, strong: 2.35, note: 2.35, tab: 1.25 };

export const BOLD = atkinson.strong.fontFamily;

/** Spacing, in points. */
export const sp = { 0: 0, 1: 1, 2: 2, 4: 4, 6: 6, 8: 8, 10: 10, 12: 12, 14: 14, 16: 16, 18: 18, 20: 20, 24: 24, 28: 28, 32: 32, 40: 40, 48: 48, 56: 56, 64: 64, 72: 72, 80: 80, 96: 96, 120: 120 } as const;
export const k = {
  gutter: 22, target: 48, button: 56, round: 28, radius: 20, small: 14, stepper: 74, widest: 480, tiny: 700, tall: 760, largeText: 1.4, topSmall: 14, slide: 12,
  stroke: 2, hair: 1, under: 2, icon: 22, iconSmall: 18, iconBig: 28, faded: 0.42, half: '50%', full: '100%', margin: 138, most: '88%',
  stage: 0.44, stageSmall: 0.36, dot: 14, input: 52, bar: 6, play: 76, knob: 26, scaleHigh: 40,
} as const;
export const ms = { fold: 240, fade: 200, pose: 1100, number: 220 } as const;

/** The background of the 3D person. Light, and the same in every look but for its warmth. */
export const TONE = LOOKS.standard.color.calm;
const none = ['#000000', '#000000', '#000000'] as const;
/** The refined 3D person: believable skin and hair, plain training clothes in muted colors. */
export const PERSON: BodyLook = {
  sky: [TONE, TONE], disc: TONE, mat: TONE, matEdge: TONE, main: none, help: none, halo: ['#000000', '#000000'],
  skin: '#c39275', blush: '#a8705c', hair: '#7d766f', face: '#3a302c', top: '#4f7a78', trim: '#456c6a', shorts: '#3b4c58',
  sock: '#c39275', shoe: '#e9e9e4', sole: '#d9dad5', shadeTint: '#84878a', shadow: '#33524f', shade: 0.34,
  steel: '#b9c4c6', plate: '#54686c', plateInner: '#6c8084', bench: '#8fa39f',
};
