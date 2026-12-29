// The colours of the five states, and a paler set for daylight. A state is always named in words too, so the colour is never
// the only thing that says it.
import type { Phase } from './model';

export type Tone = { bg: string; ink: string; soft: string; hair: string; button: string; onButton: string };
export type StateKey = Phase | 'held';
export type Light = 'full' | 'day';
export type Palette = Record<StateKey, Tone>;
/** The app's own green and ink. The green is the one accent: buttons, and nothing else as strong. */
const GREEN = '#14594B', ON_GREEN = '#FFFDF7', INK = '#193D38';
const tone = (bg: string, soft = '#46605A'): Tone => ({ bg, ink: INK, soft, hair: '#193D3830', button: GREEN, onButton: ON_GREEN });

/** Every state is one light or middling tone under dark words. Nothing here is ever dark. */
export const FULL: Palette = {
  today: tone('#FBF7EE'), ready: tone('#F0E4CB', '#4F5A4C'), work: tone('#BDD7CB', '#2F5149'), rest: tone('#D3DFE5', '#3F565B'), done: tone('#EFE1D5', '#55584F'), held: tone('#E7E3DA', '#4E5B55'),
};
/** Paler still, for a bright room or a garden. */
export const DAY: Palette = {
  today: tone('#FFFFFF'), ready: tone('#FDF7E9', '#4F5A4C'), work: tone('#E4F1EB', '#3A5A52'), rest: tone('#EFF4F7', '#465C61'), done: tone('#FCF4ED', '#55584F'), held: tone('#F6F4EF', '#4E5B55'),
};
export const palettes: Record<Light, Palette> = { full: FULL, day: DAY };

/** Part of the way from one colour to another. */
export function mix(a: string, b: string, k: number): string {
  const at = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16), t = Math.min(1, Math.max(0, k));
  return `#${[1, 3, 5].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * t).toString(16).padStart(2, '0')).join('')}`;
}
export const STATE_WORD: Record<StateKey, string> = { today: 'Today', ready: 'Getting ready', work: 'Working', rest: 'Resting', done: 'Finished', held: 'On hold' };
