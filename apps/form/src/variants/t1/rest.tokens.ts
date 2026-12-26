import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

export const scene = {
  sky: '#E3EAE7', skyLow: '#F5EDDA', dusk: '#E9C4A6', glow: '#F1DDA9', haloFaint: 0.5,
  far: '#CDDAC8', farCut: '#AEC3AA', mid: '#B5C9AD', midCut: '#94AF8F', near: '#CFDCC4', nearCut: '#B2C6A9', front: '#DEE7D3', frontCut: '#C6D4BB',
  poplar: '#5C7F68', poplarCut: '#A9C0A6', hairline: 1.1,
  blade: '#5F8264', bladeLight: '#7F9D78', stem: '#4C6A51', seed: '#A9864C', umbel: '#FFFDF7', bird: '#3C4943',
  /** Shares of the scene's height. */
  farAt: 0.43, midAt: 0.49, nearAt: 0.565, nearAtShort: 0.5,
  /** The ink and the new leaf are seen first; then the view opens, and the words follow once it is there. */
  wait: 400, open: 640, wordsAfter: 250, wordsIn: 260, wordsOut: 110, close: 540, wordsRise: 10, closed: 0.012, dissolve: 60, stillBird: 0.385, stillBirdShort: 0.33,
  breathIn: 4000, breathOut: 5200, growMs: 1100, birdMs: 3200, most: 9,
  time: 92, timeShort: 72, timeLine: 1.02, timeTight: -3,
  sun: 96, sunShort: 78,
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
  figure: { marginRight: -8 },
  time: { alignItems: 'center' },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10 },
  timeText: { fontVariant: ['tabular-nums'] },
  breath: { height: 30, alignItems: 'center', justifyContent: 'center' },
  breathWord: { position: 'absolute' },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  next: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: sp.gutter, gap: 20 },
  nextWords: { flex: 1, paddingBottom: 2 },
  instead: { flexDirection: 'row', paddingHorizontal: sp.gutter, paddingTop: 6 },
  insteadBtn: { flexShrink: 1, backgroundColor: c.page, borderWidth: 1, borderColor: '#8A9C8F' },
  steps: { flexDirection: 'row', alignItems: 'center', gap: sp.xs, paddingLeft: 11, paddingRight: sp.gutter },
  stepText: { minWidth: 96, textAlign: 'center' },
  stepBtn: { backgroundColor: 'transparent' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nudge: { minHeight: 58, minWidth: 76, borderRadius: 29, backgroundColor: c.page, borderWidth: 1, borderColor: '#8A9C8F', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  nudgeLarge: { minWidth: 72, paddingHorizontal: 6 },
  nudgeWords: { fontSize: 24, lineHeight: 30 },
  nudgePressed: { backgroundColor: c.butter },
  ready: { flex: 1, paddingHorizontal: sp.m },
});
