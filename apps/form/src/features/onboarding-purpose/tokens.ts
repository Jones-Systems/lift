// The look of "What it is for" in one place. Swap the lettering with TYPE_SETS / DEFAULT_TYPE, or while the page is running
// with `&type=form`. Each step has one quiet full-screen tone and a soft light whose place moves on as the person does.
import type { StepId } from './model';

export type TypeSet = Readonly<{ display: string; displayStrong: string; text: string; textMedium: string; textStrong: string; tighten: number }>;
export const TYPE_SETS: Readonly<Record<'formal' | 'form', TypeSet>> = {
  formal: { display: 'SchibstedGrotesk_500Medium', displayStrong: 'SchibstedGrotesk_600SemiBold', text: 'AtkinsonNext400', textMedium: 'AtkinsonNext600', textStrong: 'AtkinsonNext700', tighten: -0.022 },
  form: { display: 'Bricolage700', displayStrong: 'Bricolage700', text: 'AtkinsonNext400', textMedium: 'AtkinsonNext600', textStrong: 'AtkinsonNext700', tighten: -0.015 },
};
export type TypeSetId = keyof typeof TYPE_SETS;
export const DEFAULT_TYPE: TypeSetId = 'formal';

export const role = {
  display: { size: 36, line: 40, font: 'display', cap: 1.35 },
  title: { size: 29, line: 34, font: 'display', cap: 1.4 },
  heading: { size: 21, line: 27, font: 'displayStrong', cap: 1.6 },
  strong: { size: 18, line: 25, font: 'textMedium', cap: 2 },
  body: { size: 18, line: 26, font: 'text', cap: 2 },
  small: { size: 16, line: 22, font: 'text', cap: 2 },
  smallStrong: { size: 16, line: 22, font: 'textMedium', cap: 2 },
  button: { size: 19, line: 24, font: 'textStrong', cap: 1.6 },
} as const;
export type Role = keyof typeof role;

export type Ground = Readonly<{
  deep: boolean; base: string; glow: string; ink: string; soft: string; accent: string; /** Unselected choice, over the ground. */ rest: string; press: string;
  chosen: string; onChosen: string; onChosenSoft: string; action: string; onAction: string; line: string; sheet: string;
}>;
const light = (base: string, glow: string): Ground => ({
  deep: false, base, glow, ink: '#193d38', soft: '#48635e', accent: '#0b6957', rest: 'rgba(255,255,255,0.72)', press: 'rgba(11,105,87,0.12)',
  chosen: '#17443d', onChosen: '#fcfbf7', onChosenSoft: '#cfe3dd', action: '#0b6957', onAction: '#ffffff', line: 'rgba(25,61,56,0.16)', sheet: '#fcfbf7',
});
const deep = (base: string, glow: string): Ground => ({
  deep: true, base, glow, ink: '#fcfbf7', soft: '#d6e6e1', accent: '#f3dfae', rest: 'rgba(252,251,247,0.09)', press: 'rgba(252,251,247,0.2)',
  chosen: '#f7f0df', onChosen: '#193d38', onChosenSoft: '#48635e', action: '#f7f0df', onAction: '#173a35', line: 'rgba(252,251,247,0.22)', sheet: '#fcfbf7',
});
export const PAPER = light('#fcfbf7', '#fff3d6');

export const GROUNDS: Readonly<Record<StepId, Ground>> = {
  welcome: deep('#12332e', '#2d6a5d'), moments: light('#f8f4ea', '#fffdf6'), today: light('#f6efdf', '#fffaf0'), asks: deep('#153b36', '#336f62'),
  experience: light('#e9f2ef', '#fbfdfb'), week: light('#e2f0f0', '#f9fdfc'), place: light('#eef3ec', '#fffdf6'), ahead: deep('#143840', '#3b7473'),
  careful: light('#f7f1e6', '#fffdf8'), about: light('#f8f5ec', '#fffdf8'), research: deep('#18352f', '#3a6456'), look: light('#eaf2f1', '#fdfdfa'),
  plan: light('#f9f6ee', '#fffefa'), start: deep('#12332e', '#4a7363'),
};
/** Where the light falls, as shares of the screen. It travels across the page from the first step to the last. */
export const LIGHT_PATH: readonly (readonly [number, number])[] = [
  [0.05, 0.95], [0.1, 0.8], [0.12, 0.62], [0.16, 0.45], [0.22, 0.3], [0.32, 0.2], [0.42, 0.12], [0.52, 0.08], [0.62, 0.1], [0.72, 0.14], [0.8, 0.22], [0.86, 0.32], [0.9, 0.44], [0.92, 0.6],
];

export const S = {
  hair: 1, x2: 2, x4: 4, x6: 6, x8: 8, x10: 10, x12: 12, x16: 16, x20: 20, x24: 24, x28: 28, x32: 32, x40: 40, x48: 48, x56: 56, x64: 64,
  gutter: 24, target: 48, row: 52, button: 58, help: 26, day: 46, dayTall: 76, mark: 24, grip: 34, track: 6, thread: 3, progress: 4, figure: 270, figureSmall: 210, figureTall: 300, sheetMax: '88%', narrow: 372, low: 720, pressed: 0.72,
} as const;
export const R = { row: 26, panel: 28, sheet: 32, pill: 999 } as const;
export const MOTION = { enter: 420, step: 38, travel: 14, light: 1100, flip: 120, thread: 460, sheet: 300, press: 120 } as const;
export const DANGER = { ink: '#7a2e1d', wash: '#fbe9e1' } as const;
export const SCRIM = 'rgba(14,34,31,0.52)';
export const EASIER_SCALE = 1.16;
/** Higher contrast for the "easier to see" look: no light, stronger edges and darker quiet text. */
export function easier(g: Ground): Ground {
  return g.deep ? { ...g, base: '#0c2521', glow: '#0c2521', ink: '#ffffff', soft: '#eaf3f0', rest: 'rgba(255,255,255,0.14)', line: 'rgba(255,255,255,0.75)', action: '#ffffff', onAction: '#0c2521', chosen: '#ffffff', onChosen: '#0c2521', onChosenSoft: '#24433e' }
    : { ...g, base: '#ffffff', glow: '#ffffff', ink: '#0c2521', soft: '#24433e', accent: '#07503f', rest: '#ffffff', line: 'rgba(12,37,33,0.7)', chosen: '#0c2521', onChosen: '#ffffff', onChosenSoft: '#dcebe7', action: '#07503f' };
}
