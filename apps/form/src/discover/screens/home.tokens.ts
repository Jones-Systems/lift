import { StyleSheet } from 'react-native';
import { round, space } from '../theme.tokens';

export const h = StyleSheet.create({
  /* the week */
  week: { flexDirection: 'row', marginBottom: 14 },
  day: { flex: 1 }, dayInner: { height: 72, alignItems: 'center', justifyContent: 'center', gap: 1 },
  dayLight: { position: 'absolute', top: 0, bottom: 0, left: 0, alignItems: 'center' }, dayLightFill: { width: 46, height: 72, borderRadius: 16 },
  dayState: { height: 14, alignItems: 'center', justifyContent: 'center' }, dayDot: { width: 5, height: 5, borderRadius: 3 },
  /* today's plan, on the deep ground */
  hero: { borderRadius: round.sheet, overflow: 'hidden', minHeight: 322 },
  heroPerson: { position: 'absolute', right: -26, top: 6, width: 244, height: 250 },
  heroWords: { padding: 22, paddingBottom: 0, width: '62%', gap: 4, flexGrow: 1 },
  heroFoot: { padding: 16, paddingTop: 10 },
  heroSteps: { marginTop: 10 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  /* a person at a small size always stands on the deep ground */
  small: { borderRadius: 18, overflow: 'hidden' },
  pieces: { gap: 12, paddingHorizontal: space.edge }, piecesBox: { marginTop: 14 },
  piece: { width: 132 }, pieceArt: { height: 112, marginBottom: 6 },
  /* the group */
  group: { gap: 10 }, shares: { flexDirection: 'row', gap: 4, height: 10 }, share: { flex: 1, borderRadius: 5, overflow: 'hidden' }, shareFill: { flex: 1, borderRadius: 5, transformOrigin: 'left' },
  read: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60 },
  /* workout tab */
  plan: { marginBottom: 30 },
  closed: { paddingVertical: 9 },
  move: { minHeight: 84, flexDirection: 'row', alignItems: 'center', gap: 14 },
  /* large letters: the buttons go under the words */ moveTall: { flexDirection: 'column', alignItems: 'stretch', gap: 6, paddingVertical: 10 },
  moveRoom: { paddingVertical: 8 },
  moveArt: { width: 74, height: 72 },
  open: { gap: 14, paddingTop: 4, paddingBottom: 20 },
  stage: { height: 236, borderRadius: round.tile, overflow: 'hidden' },
  cueUnder: { marginTop: -4 },
  stageWords: { position: 'absolute', left: 18, right: 18, bottom: 14 }, stagePerson: { height: 190 },
  sets: { gap: 8, paddingHorizontal: space.edge }, set: { minWidth: 88, minHeight: 64, borderRadius: round.control, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 8 },
  tune: { flexDirection: 'row', gap: 10 }, tuneOne: { flex: 1, borderRadius: round.control, padding: 12, alignItems: 'center', gap: 6 }, tuneAsk: { position: 'absolute', right: 6, top: 25 }, tuneRow: { marginTop: 'auto', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch' },
  choice: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 6 },
  editRow: { flexDirection: 'row', gap: 4 }, upNext: { marginTop: 4, marginBottom: 6 },
  /* sheets */
  cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 20 },
  behind: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  dock: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end' },
  // Runs past the bottom edge, so the last points of the glide never show a gap.
  sheet: { borderTopLeftRadius: round.sheet, borderTopRightRadius: round.sheet, paddingTop: 20, maxHeight: '92%', marginBottom: -90, paddingBottom: 90 },
  sheetBody: { paddingHorizontal: 22, gap: 14 },
  sheetFoot: { paddingTop: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  grow: { flexGrow: 1 },
  /* coach */
  bubble: { borderRadius: 20, paddingHorizontal: 18, paddingVertical: 13, alignSelf: 'flex-start', maxWidth: '94%' },
  mine: { alignSelf: 'flex-end', marginTop: 10 },
  field: { minHeight: 56, borderRadius: 28, flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 4 },
  input: { flex: 1, minWidth: 0, minHeight: 56, outlineStyle: 'none' as 'solid' },
  opener: { borderRadius: round.control, minHeight: 54, justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 10 },
  hit: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 14 },
  hitArt: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  shrink: { flex: 1 },
  /* progress */
  chart: { height: 206, flexDirection: 'row', alignItems: 'flex-end', marginTop: 4, marginBottom: 16 },
  noChart: { minHeight: 206, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20 },
  column: { flex: 1 }, columnInner: { height: 206, justifyContent: 'flex-end', alignItems: 'center', gap: 5 },
  bar: { width: 26, gap: 2, justifyContent: 'flex-end' }, barPart: { borderRadius: 4, minHeight: 3 },
  legend: { flexDirection: 'row', gap: 18, marginBottom: 12 }, legendMark: { width: 12, height: 12, borderRadius: 4 },
  areas: { gap: 4 },
  area: { minHeight: 54, justifyContent: 'center', gap: 6 }, areaInner: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 10 },
  areaTrack: { height: 8, borderRadius: 4, overflow: 'hidden' }, areaBar: { height: 8, borderRadius: 4 },
  /* history */
  weekCard: { marginBottom: 26, gap: 6 },
  marks: { flexDirection: 'row', marginTop: 4 }, markSlot: { flex: 1 }, markInner: { alignItems: 'center', gap: 5, paddingVertical: 4 },
  markArt: { height: 48, justifyContent: 'flex-end' }, mark: { width: 24, borderRadius: 4 }, noMark: { width: 24, height: 3, borderRadius: 2 },
  markName: { minWidth: 36, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  /* small distances */
  kinds: { marginBottom: 18 }, apart: { marginTop: 18 }, near: { marginTop: 13 }, setMore: { minWidth: 54 },
  dayCard: { borderRadius: round.tile, padding: 18, gap: 2 }, dayLinks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18 },
});
export const chart = { height: 142 };
/** The height of a day in History: longer sessions stand taller. */
export const markSize = (minutes: number) => Math.round(Math.max(10, Math.min(48, minutes * 1.9)));
