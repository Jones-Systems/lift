// T9 Clear Access: measurements and shapes for Today, the week strip and the group.
import { StyleSheet } from 'react-native';
import { c, round09, size09, sp } from './kit.tokens';

/** The week follows the sun's path: it climbs to Thursday and comes down again. Discs are drawn big and rest smaller. */
export const weekSize = {
  regular: { disc: 66, rest: 0.68, arc: 9, number: 25 }, narrow: { disc: 54, rest: 0.72, arc: 6, number: 22.5 }, large: { disc: 80, rest: 0.76, arc: 8, number: 30 },
  largeCell: 96, inset: 6, badge: 22, band: 26, labelBleed: 10, labelFit: 1.9, scrollFrom: 1.4,
} as const;
export const weekTone = {
  done: { fill: c.leafWash, ink: c.leafDeep, edge: c.leaf }, today: { fill: c.sun, ink: c.ink, edge: c.ink },
  planned: { fill: c.white, ink: c.ink, edge: c.blue }, rest: { fill: '#F4EAD2', ink: c.soft, edge: c.soft }, band: '#FFF1C9',
} as const;

export const posterSize = {
  side: 10, minStage: 104, minStageCompact: 92, maxStage: 268, stageBeside: 98, footPad: 48, overlap: 38, peek: 30, peekSmall: 8,
  /** Average letter width as a share of the type size, for planning line wraps. */
  letter: 0.47,
  /** The sun and its beams stay inside the stage, clear of the words above. */
  sunShare: 0.76, lightInner: 1.17, lightOuter: 1.34, lightNear: 0.3, lightFar: 0.22, ground: 320, figureX: 0.6, figureXTuck: 0.76, badge: 96, badgeSmall: 84,
  mark: 56, markSmall: 48, markGap: 4, markArc: 7, ringOut: 3, tickOut: -4,
  liveMark: 50, liveMarkSmall: 42, pip: 11, pipGap: 3, pipRise: 15, pipClimb: 9, unitGap: 12, trailSide: 8,
} as const;
export const groupSize = { sun: 148, sunSmall: 128, litBeam: 34, dimBeam: 22, beamWide: 7, beamGap: 11, face: 62, faceCell: 70, faceLarge: 88, large: 1.25, nameWide: 56, sunGrow: 1.25, cap: 46, arc: 16, faceInset: 8 } as const;
export const biteSize = { drop: 34, badge: 66, gap: 14, next: 116, nextNarrow: 96 } as const;
export const choiceSize = { big: 92, small: 80 } as const;

const pill = { flexDirection: 'row', alignItems: 'center', borderRadius: round09.pill } as const;
export const s = StyleSheet.create({
  page: { paddingBottom: sp.s32 },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: sp.s12, paddingHorizontal: sp.s20 },
  /* week */
  weekRow: { flexDirection: 'row', alignItems: 'flex-start' },
  weekCell: { alignItems: 'center', borderRadius: round09.soft },
  weekDisc: { alignItems: 'center', justifyContent: 'center' },
  weekBadge: { position: 'absolute', right: -7, bottom: -4, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: c.day },
  /* poster */
  poster: { marginHorizontal: 10, borderRadius: 46, overflow: 'hidden' },
  doneTick: { position: 'absolute', left: 22, top: 30 },
  posterWords: { paddingHorizontal: sp.s20, gap: sp.s2, zIndex: 1 },
  posterFoot: { paddingBottom: 48 },
  posterPill: { ...pill, alignSelf: 'flex-start', gap: sp.s8, backgroundColor: c.ink, paddingVertical: sp.s4, paddingHorizontal: sp.s12, marginBottom: sp.s4 },
  liveDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: c.coral },
  badge: { position: 'absolute', alignItems: 'center', justifyContent: 'center', backgroundColor: c.white, boxShadow: '0 6px 16px rgba(17,35,60,0.14)' },
  caption: { alignItems: 'center', paddingHorizontal: sp.s20 },
  marks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-start', paddingHorizontal: 8, rowGap: sp.s4 },
  mark: { alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  markPress: { height: size09.target, alignItems: 'center', justifyContent: 'center' },
  markRing: { position: 'absolute', borderWidth: 4, borderColor: c.ink },
  trail: { alignItems: 'center', rowGap: 6 },
  trailUnit: { flexDirection: 'row', alignItems: 'center', gap: 4, marginHorizontal: 4 },
  trailWords: { marginLeft: sp.s6 },
  pips: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  pip: { width: 11, borderRadius: 5.5, backgroundColor: c.white, borderWidth: 2.5, borderColor: c.ink },
  pipDone: { backgroundColor: c.leaf, borderColor: c.leaf },
  pipNow: { backgroundColor: c.sun },
  selfStart: { alignSelf: 'flex-start' },
  start: { alignSelf: 'center', marginTop: -38, minWidth: 246, maxWidth: '92%' },
  /* short on time */
  choice: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: sp.s20, paddingTop: sp.s28, gap: sp.s8 },
  choiceStack: { flexDirection: 'column', alignItems: 'flex-start', gap: sp.s16 },
  suns: { flexDirection: 'row', alignItems: 'center', gap: -8 },
  sunDisc: { alignItems: 'center', justifyContent: 'center' },
  choiceTick: { position: 'absolute', right: 0, top: 0 },
  /* group */
  group: { marginTop: sp.s28 },
  groupBody: { backgroundColor: c.blue, paddingHorizontal: sp.s20, alignItems: 'center' },
  beam: { position: 'absolute', borderRadius: 999 },
  beamDim: { backgroundColor: '#5C7FDD' },
  beamLit: { backgroundColor: c.sun },
  daySun: { backgroundColor: c.sun },
  groupSun: { backgroundColor: c.sun, alignItems: 'center', justifyContent: 'center' },
  people: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: -sp.s8 },
  peopleRows: { marginTop: sp.s8, rowGap: sp.s8 },
  person: { alignItems: 'center', gap: sp.s2 },
  personTick: { position: 'absolute', right: 0, bottom: 0, borderRadius: 13, borderWidth: 2, borderColor: c.blue },
  bubble: { alignSelf: 'stretch', backgroundColor: c.white, borderRadius: 34, paddingVertical: sp.s16, paddingHorizontal: sp.s20, marginTop: sp.s16, gap: sp.s4 },
  bubbleTip: { position: 'absolute', top: -9, width: 26, height: 26, borderRadius: 6, backgroundColor: c.white, marginLeft: -13 },
  bubbleFoot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: sp.s12, marginTop: sp.s8 },
  bubbleFootStack: { flexDirection: 'column', alignItems: 'flex-start' },
  /* snacks */
  bites: { flexDirection: 'row', justifyContent: 'center', gap: 14, paddingTop: sp.s16, paddingHorizontal: sp.s16 },
  bitesStack: { flexDirection: 'column', alignItems: 'center', gap: sp.s28 },
  bite: { alignItems: 'center', gap: sp.s8 },
  biteLeft: { left: -4 },
  biteRight: { right: -4 },
  biteBadge: { position: 'absolute', bottom: 2, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' },
  biteDone: { gap: sp.s6 },
  sectionHead: { paddingHorizontal: sp.s20, gap: sp.s2 },
  /* next */
  next: { marginHorizontal: sp.s16, marginTop: sp.s12, flexDirection: 'row', alignItems: 'center', gap: sp.s12, borderRadius: 999, paddingRight: sp.s20 },
  nextStack: { borderRadius: 44, flexDirection: 'column', alignItems: 'flex-start', padding: sp.s20 },
  nextDisc: { alignItems: 'center', justifyContent: 'flex-end' },
  space: { height: sp.s28 },
});

/** Each person's quiet colour, always with their initial and name. */
export const peopleTone: Record<string, string> = { you: c.sunWash, maple: c.coralWash, robin: c.leafWash, juniper: '#E9E0F5', sunny: c.blueWash };
