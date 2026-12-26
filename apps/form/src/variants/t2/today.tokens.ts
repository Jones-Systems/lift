import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

export const room = { dockGap: 10, dock: 66, side: 14, dialMin: 168, figureInDial: 0.68, figureLift: 0.13, figureShort: 0.64, liftShort: 0.17, dialLarge: 0.5, moon: 66, moonAt: 51, moonAtShort: 64, moonEdge: 8, pool: 1.32, sat: [92, 94, 74], satShort: [76, 88, 60], satLive: [94, 84], satLiveShort: [84, 80] } as const;

export const day = StyleSheet.create({
  stage: { paddingTop: sp.xs },
  hello: { paddingHorizontal: sp.gutter },
  week: { alignItems: 'center', marginTop: 6 },
  middle: { flexGrow: 1, justifyContent: 'center', marginTop: -12 },
  soFar: { paddingHorizontal: sp.gutter, paddingBottom: sp.m },
  middleFlow: { paddingTop: sp.m },
  dialRow: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  poolIn: { position: 'absolute' },
  sat: { position: 'absolute', borderRadius: 60, alignItems: 'center', justifyContent: 'center', backgroundColor: c.lift },
  moonPress: { width: 66, height: 66, borderRadius: 33, alignItems: 'center', justifyContent: 'center' },
  moonWords: { lineHeight: 17 },
  satPeach: { backgroundColor: c.peachWash }, satLime: { backgroundColor: c.limeWash },
  words: { paddingHorizontal: sp.gutter, alignItems: 'center' },
  wordsBig: { paddingHorizontal: sp.gutter, gap: sp.xs },
  start: { paddingHorizontal: room.side, marginTop: sp.m },
  restWords: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 34, gap: sp.xs },

  groupHead: { paddingLeft: 96, paddingRight: sp.gutter },
  orbitTotal: { position: 'absolute', left: sp.gutter - 2 },
  person: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 10 },
  personFlow: { flexDirection: 'row', alignItems: 'center', gap: sp.m, paddingHorizontal: sp.gutter, paddingVertical: sp.s },
  face: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  faceBack: { position: 'absolute', left: -4, top: -4, right: -4, bottom: -4, borderRadius: 33, backgroundColor: c.night },
  faceIn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.lift2 },
  faceYou: { backgroundColor: c.limeWash },
  faceSent: { backgroundColor: c.lilac },
  personWords: { flex: 1 },
  cheer: { width: 52, height: 52, borderRadius: 26 },
  totalFlow: { paddingHorizontal: sp.gutter, paddingTop: sp.s },

  snacks: { marginTop: 46 },
  snackHead: { paddingHorizontal: sp.gutter },
  snackLane: { paddingHorizontal: sp.gutter, paddingTop: sp.s, gap: 6, alignItems: 'flex-start' },
  snack: { alignItems: 'center' },
  snackPool: { alignItems: 'center', justifyContent: 'center', backgroundColor: c.lift, borderRadius: 100, overflow: 'hidden' },
  snackDone: { backgroundColor: c.limeWash },
  snackWords: { width: 164, paddingTop: 10, alignItems: 'center' },
  snackBadge: { position: 'absolute', right: 2, top: 6, minWidth: 58, minHeight: 32, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: c.lime, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  next: { marginTop: 50 },
  nextHead: { paddingHorizontal: sp.gutter, marginBottom: sp.s },

  sheetBody: { paddingHorizontal: sp.gutter, gap: sp.m },
  sheetFigure: { alignItems: 'center', justifyContent: 'center' },
  step: { flexDirection: 'row', gap: sp.m, alignItems: 'flex-start' },
  stepDot: { minWidth: 30, minHeight: 30, borderRadius: 18, backgroundColor: c.lift2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  stepText: { flex: 1, paddingTop: 3 },
});
