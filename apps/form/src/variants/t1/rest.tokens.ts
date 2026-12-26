import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

export const scene = {
  sky: '#E6EEEA', skyLow: '#F8EFD9', dusk: '#F3C9A8', glow: '#F9E2A6', far: '#CFDFCB', mid: '#B5CDAE', near: '#D5E2CB', nearLight: '#E2EBD8',
  bird: '#55625A', birdWing: '#33413A', haloFaint: 0.55, pine: '#6E9A76', pineDeep: '#54806A',
  /** Shares of the scene's height. */
  farAt: 0.43, midAt: 0.49, nearAt: 0.565, nearAtShort: 0.5,
  open: 620, close: 560, wait: 90, doubleTap: 400, breathIn: 4000, breathOut: 5200,
  time: 92, timeShort: 72, timeLine: 1.02, timeTight: -3,
  sun: 104, sunShort: 84, most: 9, birdMs: 2600,
} as const;

export const rest = StyleSheet.create({
  free: { position: 'absolute' },
  fill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  view: { position: 'absolute', left: 0, top: 0, transformOrigin: '0% 0%' },
  window: { position: 'absolute', overflow: 'hidden', backgroundColor: scene.sky },
  stack: { flex: 1 },
  scroll: { flex: 1 },
  scrollInner: { paddingBottom: sp.s, gap: sp.s },
  words: { paddingHorizontal: sp.gutter },
  wordsTall: { paddingTop: 10, gap: 6 },
  inked: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s, minHeight: 32, paddingTop: 6 },
  leaf: { width: 20, height: 26 },
  wing: { position: 'absolute', left: 12, top: 0, width: 20, height: 36 },
  figure: { marginRight: -8 },
  time: { alignItems: 'center' },
  timeText: { fontVariant: ['tabular-nums'] },
  breath: { height: 30, alignItems: 'center', justifyContent: 'center' },
  breathWord: { position: 'absolute' },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  next: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: sp.gutter },
  nextWords: { flex: 1, paddingBottom: 2 },
  steps: { flexDirection: 'row', alignItems: 'center', gap: sp.xs, paddingLeft: 11, paddingRight: sp.gutter },
  stepsLarge: { flexWrap: 'wrap' },
  fix: { flexGrow: 1, justifyContent: 'flex-end' },
  stepText: { minWidth: 96, textAlign: 'center' },
  stepBtn: { backgroundColor: 'transparent' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: sp.gutter, paddingTop: sp.xs },
  controlsLarge: { flexWrap: 'wrap', justifyContent: 'center' },
  nudge: { minHeight: 58, minWidth: 76, borderRadius: 29, backgroundColor: c.page, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  nudgePressed: { backgroundColor: c.butter },
  ready: { flex: 1, paddingHorizontal: sp.m },
  readyLarge: { flexBasis: '100%' },
  hint: { marginLeft: sp.gutter, maxWidth: 170, marginBottom: sp.xs },
});
