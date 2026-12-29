import { StyleSheet } from 'react-native';

/**
 * Harbor's page is one color from edge to edge. It says where you are: daylight on the everyday pages, deep evergreen
 * while you train, a darker blue-green for the pause between sets, and a warm evening light when you have finished.
 */
export type ToneName = 'day' | 'work' | 'rest' | 'done';
const light = {
  ink: '#16382F', muted: '#465C53', action: '#0B5747', pressed: '#073F33', onAction: '#FFFDF6',
  surface: '#FFFDF6A8', raised: '#FFFDF6', chosen: '#0B57471F', line: '#16382F29', border: '#5F776D',
};
const dark = {
  ink: '#F7F3E8', muted: '#D0DDD5', action: '#F4E3BF', pressed: '#DDC899', onAction: '#17352E',
  surface: '#F7F3E817', raised: '#2C5D54', chosen: '#F4E3BF2E', line: '#F7F3E830', border: '#A9BFB4',
};
export const tones = {
  day: { ...light, field: ['#CFDCCD', '#EDECDF'] },
  work: { ...dark, field: ['#22524A', '#143C36'] },
  rest: { ...dark, raised: '#24485A', muted: '#C6D5DA', border: '#9DB4BD', field: ['#1C3F50', '#102A38'] },
  done: { ...light, muted: '#52584A', surface: '#FFFDF699', field: ['#EDCFA4', '#F4EAD8'] },
} as const satisfies Record<ToneName, unknown>;
export type Tone = (typeof tones)[ToneName];
export const isDark = (tone: ToneName) => tone === 'work' || tone === 'rest';

export const field = {
  /** The color change reaches its final value here, so footers and lists sit on one even color. */
  settle: 0.7,
  /** Milliseconds for one page color to become the next. */
  change: 360, calm: 180,
  /** The most a warm light can add at the top of the page as the workout fills up. */
  warm: '#E0A860', warmth: 0.13, warmReach: 0.55,
  /** How far a rest brightens toward the color of the next set. */
  dawn: 0.92,
};
export const s = StyleSheet.create({
  field: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  layer: { ...StyleSheet.absoluteFill },
});
