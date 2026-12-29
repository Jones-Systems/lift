// Three small shifts of the same app: standard, refined, clinical. Every colour, face and size of the ten versions lives here.
import type { Look } from './model';
import { gaps } from './tokens';

export type StyleId = 'standard' | 'refined' | 'clinical';
export type Skin = Readonly<{
  bg: string; panel: string; ink: string; soft: string; accent: string; accentLip: string; onAccent: string;
  /** Quiet fills, from faint to clear. */ tint: string; tint2: string; sand: string; line: string; /** The calm tone behind today's workout. */ calm: string; mark: string;
  shadow: string; scrim: string;
}>;

const standard: Skin = {
  bg: '#fcfbf7', panel: '#ffffff', ink: '#193d38', soft: '#48635d', accent: '#0b6957', accentLip: '#095646', onAccent: '#ffffff',
  tint: '#e4ecee', tint2: '#cfdcdf', sand: '#f4f0e6', line: '#dbe0da', calm: '#dfe9ea', mark: '#d5e8e1', shadow: '0 -10px 34px rgba(25,61,56,0.13)', scrim: '#193d3826',
};
const refined: Skin = {
  bg: '#faf8f2', panel: '#fffefa', ink: '#26352f', soft: '#56635c', accent: '#24483f', accentLip: '#24483f', onAccent: '#ffffff',
  tint: '#eeebe1', tint2: '#dcd8ca', sand: '#f3efe5', line: '#e2ddd0', calm: '#eceae0', mark: '#dfe7df', shadow: '0 -8px 30px rgba(38,53,47,0.11)', scrim: '#26352f22',
};
const clinical: Skin = {
  bg: '#f7fafc', panel: '#ffffff', ink: '#22343f', soft: '#4e6270', accent: '#2a6289', accentLip: '#2a6289', onAccent: '#ffffff',
  tint: '#e7eef3', tint2: '#ccdae4', sand: '#eef3f6', line: '#d9e3ea', calm: '#dfe8ee', mark: '#d3e4ef', shadow: '0 -8px 30px rgba(34,52,63,0.12)', scrim: '#22343f22',
};
const base = { standard, refined, clinical };
/** Quiet backgrounds a person can choose. All of them light. */
const tones: Record<StyleId, Record<Look['tone'], Partial<Skin>>> = {
  standard: { paper: {}, cool: { bg: '#f5f8f8', sand: '#e9efef' }, warm: { bg: '#fbf6ec', sand: '#f3ecdc', tint: '#ebe9df', calm: '#eae6da' } },
  refined: { paper: {}, cool: { bg: '#f6f8f7', sand: '#ebefed', tint: '#e8edeb', calm: '#e5ebe8' }, warm: { bg: '#fbf5ea', sand: '#f4ebdb' } },
  clinical: { paper: {}, cool: { bg: '#f1f6fa' }, warm: { bg: '#faf9f6', sand: '#f1efe9' } },
};
export const skinFor = (style: StyleId, tone: Look['tone']): Skin => ({ ...base[style], ...tones[style][tone] });
export const toneLabels: Record<Look['tone'], string> = { paper: 'Paper', cool: 'Cooler', warm: 'Warmer' };
export const textScale: Record<Look['text'], number> = { standard: 1, larger: 1.2, largest: 1.5 };

export type FaceId = 'text' | 'strong' | 'title' | 'num';
const text = 'AtkinsonNext400', strong = 'AtkinsonNext600';
export const faces: Record<StyleId, Record<FaceId, string>> = {
  standard: { text, strong, title: 'Bricolage700', num: strong },
  refined: { text, strong, title: 'CapNewsreader500', num: 'CapNewsreader400' },
  clinical: { text, strong, title: 'SchibstedGrotesk_600SemiBold', num: 'SchibstedGrotesk_600SemiBold' },
};
export const shape: Record<StyleId, { gutter: number; radius: number; button: number; gap: number; tight: number }> = {
  standard: { gutter: 20, radius: 26, button: 29, gap: gaps.s14, tight: 0 },
  refined: { gutter: 24, radius: 22, button: 27, gap: gaps.s22, tight: -0.2 },
  clinical: { gutter: 18, radius: 20, button: 16, gap: gaps.s10, tight: -0.4 },
};
