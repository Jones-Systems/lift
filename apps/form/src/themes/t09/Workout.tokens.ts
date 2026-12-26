// Shapes, measurements and styles for the T9 workout: getting ready, a set, a rest, a pause and the finish.
import { StyleSheet } from 'react-native';
import { c, round09, size09, sp } from './kit.tokens';

export const w = {
  bar: 56, railTall: 76, railCompact: 60, mark: 64, markCompact: 56, markSlot: 70, stepSlot: 56, step: 42, trail: 7,
  action: 66, side: 58, sideCompact: 54, stepTall: 66, stepCompact: 60, stepBtn: 56, stepLip: 3, bodyweight: 52,
  row: 60, sunBase: 100, restSun: 112, restSunCompact: 64, stop: 78, stopCompact: 68, stopSlot: 86, stopSlotCompact: 80,
  cheer: 128, pauseSun: 124, pauseRoom: 112, clock: 88, hillCompact: 72, clockNarrow: 72, sideGrow: 1.3, beam: 3, beamReach: 5, ringNear: 1.17, ringFar: 1.34, arc: 4, pill: 40, minScene: 270, minSceneCompact: 205, restInfo: 164, restInfoCompact: 142, hill: 130, off: 0.42,
} as const;

/** Rest runs from clear blue through rose to golden light, so the sky itself says how far along it is. Dusk is for a pause. */
export const restSky = {
  blue: { from: c.sky, mid: '#C8D8F8', to: c.blueWash }, rose: { from: '#E0D0E8', mid: '#EEDAE4', to: c.coralWash }, gold: { from: '#F8DFA8', mid: '#FAE6BE', to: '#FDF4DF' },
  dusk: { from: c.sky, mid: '#D9D0E6', to: '#F6DDC9' }, dawn: { from: '#CBDAF8', mid: c.blueWash, to: '#F1F4FA' }, sunrise: { from: c.sky, mid: '#D8DAEE', to: c.sunWash },
} as const;
/** Light itself: the beams, the two soft rings around every sun, and how strongly a movement's colour tints them. */
export const light = { beam: '#FFF7E0', halo: '#FFF7E070', tint: '40' } as const;
/** How the sun and the figure come closer: one soft arrival with hardly any overshoot. */
export const calm09 = { damping: 17, stiffness: 150, mass: 0.8 } as const;
export const lipTone = {
  white: { face: c.white, lip: '#C9BFA8' }, wash: { face: c.white, lip: '#11233C38' },
  cream: { face: '#F8F1E1', lip: c.line }, chosen: { face: c.sun, lip: c.sunDeep }, go: { face: c.blue, lip: c.blueDeep },
} as const;
export type LipTone = keyof typeof lipTone;

const cover = StyleSheet.absoluteFill;
export const ws = StyleSheet.create({
  cover: { ...cover },
  screen: { flex: 1, overflow: 'hidden' },
  shrink: { flexShrink: 1 },
  grow: { flex: 1 },
  row: { flexDirection: 'row' },
  start: { alignSelf: 'flex-start' },
  ground: { flex: 1 },
  bar: { height: w.bar, flexDirection: 'row', alignItems: 'center', gap: sp.s8, paddingHorizontal: sp.s16 },
  barMiddle: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s8 },
  tabular: { fontVariant: ['tabular-nums'] },
  pausePill: { height: w.bar, borderRadius: round09.pill, backgroundColor: c.white, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s8, paddingHorizontal: sp.s16 },

  railMark: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  railFace: { alignItems: 'center', justifyContent: 'center', backgroundColor: c.white, overflow: 'hidden' },
  railRing: { position: 'absolute', borderColor: c.ink, borderWidth: 4 },

  sceneRow: { height: w.row, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp.s8, paddingHorizontal: size09.gutter },
  sceneRowWrap: { height: 'auto', minHeight: w.row, flexWrap: 'wrap', paddingVertical: sp.s4 },
  setPill: { minHeight: w.pill, borderRadius: round09.pill, backgroundColor: c.ink, flexDirection: 'row', alignItems: 'center', gap: sp.s8, paddingHorizontal: sp.s16, paddingVertical: sp.s4 },
  setPillDone: { backgroundColor: c.leaf },
  howTo: { minHeight: w.bar, borderRadius: round09.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s8, paddingHorizontal: sp.s16 },

  steppers: { paddingHorizontal: size09.gutter, justifyContent: 'flex-end' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: round09.pill, paddingHorizontal: sp.s4 },
  stepValue: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s8 },
  bodyweight: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s10, minHeight: w.bodyweight },
  action: { flexDirection: 'row', alignItems: 'stretch', gap: sp.s8, paddingHorizontal: size09.gutter },
  mainFace: { flexGrow: 1, minHeight: w.action, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.s10, paddingHorizontal: sp.s10, paddingVertical: sp.s10 },
  editFace: { paddingHorizontal: sp.s8 },
  sideFace: { minHeight: w.action, flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  flowPair: { flexDirection: 'row', gap: sp.s12, backgroundColor: c.white, paddingHorizontal: size09.gutter, paddingVertical: sp.s16 },
  pinned: { backgroundColor: c.white, paddingTop: sp.s10, borderTopLeftRadius: round09.pebble, borderTopRightRadius: round09.pebble },

  sunBox: { position: 'absolute', left: -w.sunBase / 2, top: -w.sunBase / 2, width: w.sunBase, height: w.sunBase },
  sunDisc: { ...cover, borderRadius: w.sunBase / 2, backgroundColor: c.sun },
  sunHalo: { ...cover, borderRadius: w.sunBase / 2, backgroundColor: light.halo },
  sunRing: { ...cover, borderRadius: w.sunBase / 2, borderWidth: 2, borderColor: c.white },
  sunBeams: { position: 'absolute', left: -w.sunBase * 2, top: -w.sunBase * 2, width: w.sunBase * w.beamReach, height: w.sunBase * w.beamReach },

  restWords: { position: 'absolute', left: size09.gutter },
  allDone: { justifyContent: 'center', gap: sp.s6 },
  white: { backgroundColor: c.white },
  clock: { minWidth: 230 },
  clockNarrow: { fontSize: w.clockNarrow, lineHeight: 76 },
  breath: { flexDirection: 'row', alignItems: 'center', gap: sp.s8, minHeight: 32, minWidth: 180 },
  breathRing: { width: 22, height: 22, borderRadius: 11, borderWidth: 4, borderColor: c.ink },
  restInfo: { paddingHorizontal: size09.gutter, gap: sp.s10 },
  restInfoFit: { flex: 1, justifyContent: 'flex-end' },
  change: { alignItems: 'center' },
  lastSet: { minHeight: w.bar, flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingHorizontal: sp.s16, paddingVertical: sp.s6 },

  lastSetNarrow: { gap: sp.s8, paddingHorizontal: sp.s12 },

  cheer: { position: 'absolute', left: -w.cheer / 2, top: -w.cheer / 2, width: w.cheer, height: w.cheer, alignItems: 'center', justifyContent: 'center' },
  cheerDisc: { width: w.cheer, height: w.cheer, borderRadius: w.cheer / 2, backgroundColor: c.leaf, alignItems: 'center', justifyContent: 'center', borderWidth: 6, borderColor: c.white, boxShadow: '0 14px 30px rgba(17,35,60,0.28)' },
  cheerRing: { ...cover, borderRadius: w.cheer / 2, borderWidth: 3, borderColor: c.white },
  cheerBeam: { position: 'absolute', left: (w.cheer - w.beam) / 2, top: w.cheer / 2 - 17, width: w.beam, height: 34, borderRadius: w.beam, backgroundColor: c.white },

  cheerWords: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center' },
  cheerPill: { backgroundColor: c.white, borderRadius: round09.pill, paddingHorizontal: sp.s28, paddingVertical: sp.s8, boxShadow: '0 8px 22px rgba(17,35,60,0.22)' },

  dawn: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' },
  readyHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp.s12, paddingHorizontal: size09.gutter },
  choices: { gap: sp.s10, paddingHorizontal: size09.gutter, paddingVertical: sp.s4 },
  choice: { flexGrow: 1, minHeight: 62, paddingHorizontal: sp.s20, paddingVertical: sp.s6, alignItems: 'flex-start', justifyContent: 'center' },
  choiceTop: { flexDirection: 'row', alignItems: 'center', gap: sp.s6 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: sp.s16, rowGap: sp.s4 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: sp.s6 },
  stop: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingRight: size09.gutter },
  stopsPlain: { gap: sp.s16, paddingTop: sp.s8, paddingLeft: size09.gutter },
  stopDisc: { alignItems: 'center', justifyContent: 'flex-end' },
  startBar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: sp.s28 },

  sheetStep: { flexDirection: 'row', alignItems: 'center', gap: sp.s16, paddingVertical: sp.s8 },
  sheetNumber: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  sheetScene: { borderRadius: round09.pebble, overflow: 'hidden' },
  setBubble: { borderRadius: round09.soft, paddingHorizontal: sp.s16, paddingVertical: sp.s10, minWidth: 104 },

  paused: { backgroundColor: c.white },
  sunLight: { backgroundColor: light.halo },
  sunPlain: { backgroundColor: c.sun },
  wave: { borderWidth: 3, borderColor: c.white },
  pauseBody: { gap: sp.s12, paddingTop: sp.s10 },
  pauseSlim: { gap: sp.s6, paddingTop: sp.s6 },
  sheetBody: { gap: sp.s12 },
  pauseBlobs: { flexDirection: 'row', flexWrap: 'wrap', gap: sp.s12 },
  pauseBlob: { flexGrow: 1, padding: sp.s16, alignItems: 'flex-start', justifyContent: 'space-between', gap: sp.s8 },
  pauseLine: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, minHeight: size09.target, paddingHorizontal: sp.s8, paddingVertical: sp.s4 },
  pauseIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: c.white },
  textButton: { minHeight: size09.target, alignItems: 'center', justifyContent: 'center', paddingHorizontal: sp.s16 },
  underline: { textDecorationLine: 'underline' },

  finish: { backgroundColor: c.white },
  finishScroll: { flexGrow: 1 },
  party: { overflow: 'hidden' },
  finishWords: { gap: sp.s6 },
  statWrap: { flexWrap: 'wrap', alignItems: 'center', gap: sp.s10 },
  statPillBack: { borderRadius: round09.pill },
  statPill: { flexDirection: 'row', alignItems: 'center', gap: sp.s8, paddingHorizontal: sp.s16, paddingVertical: sp.s6 },
  statRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: sp.s6 },
  stat: { alignItems: 'center', justifyContent: 'center' },
  rolling: { flexDirection: 'row', overflow: 'hidden' },
  finishFoot: { backgroundColor: c.white, paddingTop: sp.s8, paddingHorizontal: size09.gutter, gap: sp.s8 },
});
