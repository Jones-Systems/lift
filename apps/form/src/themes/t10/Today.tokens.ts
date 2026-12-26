// Measurements for the T10 Today screen: the week's arc across the sky, the ring of light round the figure, the group's
// constellation and the small lights below. Points, unless a name says share.
import { StyleSheet } from 'react-native';
import { g, glow, size10, sp } from './kit.tokens';

export const arc = {
  margin: 27, marginNarrow: 24, bow: 26, bowCompact: 14, head: 30, headCompact: 22, label: 22, line: 19,
  moon: 17, done: 11, planned: 8, rest: 3, haloToday: 124, haloDone: 58, haloPlanned: 46, spot: 104, thread: 3,
} as const;
export const ring = {
  drop: 24, dropCompact: 14, pad: 20, least: 82, most: 150, from: 20, sweep: 318, end: 346, moveGap: 1.8, setGap: 1,
  orb: 34, orbShown: 42, halo: 82, bead: 4, beadLit: 6, beadNow: 8, thread: 3, figure: 1.98, figureLift: 0.9, corner: 84, root: -3, lift: 8,
} as const;
/** Everything on the first screen that is not the ring, so the ring can take what is left on any phone. */
export const room = { greeting: 47, greetingCompact: 40, caption: 20, name: 44, nameNarrow: 37, start: 80, startCompact: 72, short: 56, gaps: 20, set: 27 } as const;
export const start = { width: 236, height: 68, heightCompact: 60, halo: 430, flat: 0.52 } as const;
export const sky = { height: 292, over: 110, above: sp.s40, head: 85, star: 88, starTop: 34, moon: 40, moonHalo: 190, moonSmall: 14, moonSmallHalo: 72, arrive: 24, spark: 7, sparkStep: 4.5, haloBase: 48, haloStep: 26, thread: 2, cheer: 2.6, rowLarge: 96 } as const;
export const snack = { orb: 104, ball: 72, halo: 190, overlap: -12 } as const;
export const next = { light: 58, ball: 46, halo: 124, step: 30 } as const;
export const tints = { moonEdge: '#8FE3DD', moonShade: '#C9D4F5', night: '#232B55', moonDark: '#3A4377', glassLight: '#6272B4', glass: '#37427C', glassEdge: '#28315F' } as const;

export const st = StyleSheet.create({
  /** The outline of a focused light follows a soft shape. */
  round: { borderRadius: 26 },
  hello: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingHorizontal: size10.gutter },
  helloShort: { minHeight: room.greetingCompact, paddingBottom: sp.s6 },
  groupLight: { flexDirection: 'row', alignItems: 'center', gap: sp.s8, minHeight: size10.target, borderRadius: 26, marginVertical: -sp.s4, paddingHorizontal: sp.s8, marginRight: -sp.s8 },
  groupLightShort: { marginVertical: -sp.s8 },
  groupMoon: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  day: { position: 'absolute', top: 0, alignItems: 'center' },
  dayArt: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  dayWords: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  spot: { position: 'absolute', left: 0, top: 0 },
  figure: { position: 'absolute' },
  orb: { position: 'absolute', width: size10.target, height: size10.target, borderRadius: size10.target / 2, alignItems: 'center', justifyContent: 'center' },
  orbCore: { alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  corner: { position: 'absolute', width: ring.corner },
  cornerLeft: { left: size10.gutter, alignItems: 'flex-start' },
  cornerLow: { bottom: room.caption - 8 },
  cornerRight: { right: size10.gutter, alignItems: 'flex-end' },
  caption: { alignItems: 'center', paddingHorizontal: size10.gutter },
  name: { alignItems: 'center', paddingHorizontal: size10.gutter, paddingTop: sp.s4 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: sp.s16, rowGap: sp.s2, paddingHorizontal: size10.gutter, paddingTop: sp.s8 },
  hint: { flexDirection: 'row', alignItems: 'center', gap: sp.s6 },
  startWrap: { alignItems: 'center', justifyContent: 'center', paddingTop: sp.s12 },
  startHalo: { position: 'absolute' },
  start: { minWidth: start.width, minHeight: start.height, borderRadius: 999, paddingHorizontal: sp.s32, paddingVertical: sp.s12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s12, backgroundColor: g.mint, boxShadow: glow.mint },
  startCompact: { minHeight: start.heightCompact },
  short: { alignItems: 'center', paddingTop: sp.s4 },
  section: { paddingTop: sky.above },
  groupHead: { paddingLeft: size10.gutter, gap: sp.s4 },
  star: { position: 'absolute', width: sky.star, alignItems: 'center' },
  starRow: { flexDirection: 'row', alignItems: 'center', gap: sp.s16, minHeight: sky.rowLarge, paddingHorizontal: size10.gutter },
  starArt: { width: 68, height: 68, alignItems: 'center', justifyContent: 'center' },
  note: { paddingHorizontal: size10.gutter, paddingTop: sp.s4, gap: sp.s12, alignItems: 'flex-start' },
  noteRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: sp.s12 },
  noteTall: { alignItems: 'flex-start', gap: sp.s12 },
  noteWords: { flexGrow: 1, flexShrink: 1, flexBasis: 150 },
  snacks: { paddingHorizontal: size10.gutter, paddingTop: sp.s12 },
  snack: { flexDirection: 'row', alignItems: 'center', gap: sp.s16, minHeight: snack.orb },
  snackTall: { flexDirection: 'column', alignItems: 'flex-start', gap: sp.s4 },
  snackBack: { flexDirection: 'row-reverse' },
  snackClose: { marginTop: snack.overlap },
  snackApart: { marginTop: sp.s12 },
  snackWords: { flex: 1, gap: sp.s2 },
  nextRow: { flexDirection: 'row', paddingHorizontal: size10.gutter, gap: sp.s16, paddingTop: sp.s16 },
  nextColumn: { flexDirection: 'column' },
  nextItem: { flex: 1, gap: sp.s2, minHeight: 130 },
  nextLight: { alignItems: 'center', justifyContent: 'center', marginBottom: sp.s6 },
  head: { paddingHorizontal: size10.gutter, gap: sp.s2 },
});
