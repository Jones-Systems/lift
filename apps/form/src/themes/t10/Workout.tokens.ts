// Measurements and styles for the Twilight workout: a thread across the sky, arcs of light to set, and room to breathe.
import { StyleSheet } from 'react-native';
import { g, glow, size10, sp } from './kit.tokens';

/** The journey thread: big orbs for exercises, small beads for their sets. */
export const jt = {
  height: 78, heightCompact: 58, swing: 9, swingCompact: 6, pad: 27, tail: 21, touch: 52,
  orb: 13.5, orbCompact: 12.5, now: 18, nowCompact: 15.5, clear: 4.5, beadStep: 7.5, nowClear: 9, nowStep: 26, nowStepCompact: 23,
  bead: 2.8, beadLit: 4.2, openRing: 6.5, openDone: 7.5, here: 4.6, hereRing: 8.5, hereGlow: 14, thread: 2.6, end: 20, check: 17, stepBox: 46, orbBox: 74,
} as const;
/** Arc dials. Angles are degrees, clockwise from three o'clock. */
export const dt = {
  from: 170, sweep: 200, edge: 18, edgeCompact: 13, button: 56, buttonCompact: 52, drop: 3, stroke: 6, glowStroke: 20, bead: 3.3, beadOff: 2, head: 6, headGlow: 15, headGlowCompact: 11, tuck: 11, tuckCompact: 6,
  maxWidth: 190, large: 204, largeCompact: 168, number: 0.8, unit: 0.29, handleArea: 16, apart: 5,
} as const;
/** The pulse that flies from the button to a set's bead. */
export const flight = { ms: 820, streak: 130, arrive: 560, ring: 30, after: 620, settle: 450 } as const;
export const live = {
  bar: 52, gap: 10, gapCompact: 5, stepButton: 56, log: 66, logCompact: 60, minFigure: 120, glowOpacity: 0.34, sheetFigure: 250, stepOrb: 44,
} as const;
export const tint = { onMint: g.dark, bead: '#8C97C2', orbOff: '#2A3260', core: '#FFFFFF', mint: '#A5F4EC2E', violet: '#BFB1FF33', side: '#FFFFFF12', ring: '#AEB8E0', sky: '#10253A' } as const;

export const w = StyleSheet.create({
  top: { height: live.bar, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  time: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s8, flexShrink: 1 },
  digits: { fontVariant: ['tabular-nums'] },
  rider: { position: 'absolute', left: 0, top: 0 },
  orbTouch: { width: jt.touch, height: jt.touch, borderRadius: jt.touch / 2, alignItems: 'center', justifyContent: 'center' },
  orbNumber: { fontSize: 17, lineHeight: 22 },
  words: { gap: sp.s2 },
  setLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: sp.s6 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  stageCompact: { flex: 1, alignItems: 'flex-start', justifyContent: 'flex-end', paddingLeft: sp.s16 },
  behind: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', right: 0, top: sp.s6 },
  cornerLeft: { position: 'absolute', left: 0, top: sp.s6 },
  hint: { position: 'absolute', top: sp.s6, minHeight: size10.target, flexDirection: 'row', alignItems: 'center', gap: sp.s6 },
  hintLeft: { left: 0 },
  hintUnder: { left: 0, top: sp.s6 + size10.target },
  hintRight: { right: 0, top: sp.s6 + size10.target },
  spoken: { position: 'absolute', width: 1, height: 1, overflow: 'hidden' },
  hintSide: { flexDirection: 'row', alignItems: 'center', gap: sp.s6 },
  dials: { flexDirection: 'row', justifyContent: 'space-between' },
  dialsCompact: { marginHorizontal: -sp.s8 },
  dialsLarge: { alignItems: 'center', gap: sp.s20 },
  rowLarge: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  dialWords: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  dialBtn: { position: 'absolute' },
  moon: { alignItems: 'center', justifyContent: 'center' },
  logGlow: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 60, boxShadow: '0 0 44px 10px rgba(165,244,236,0.42)' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: sp.s10 },
  barMain: { flex: 1 },
  logBtn: { paddingHorizontal: sp.s8 },
  steps: { gap: sp.s20, paddingTop: sp.s8 },
  roomLarge: { gap: sp.s10, paddingTop: sp.s4, paddingBottom: sp.s40 },
  step: { flexDirection: 'row', alignItems: 'center', gap: sp.s16 },
  sets: { gap: sp.s8 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, minHeight: 32 },
  setDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: g.mint, boxShadow: glow.mint },
  sheetFigure: { alignItems: 'center' },
});
