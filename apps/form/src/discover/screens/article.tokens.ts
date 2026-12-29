import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import { cut } from '../shell.tokens';
import { round } from '../theme.tokens';

/** `line` is how far down the window the eye usually rests. `measure` is about 62 letters. */
export const reading = { strip: 66, line: 0.42, wide: 1000, measure: 610 };
/** Only a browser can hold a column still beside a moving page. The website is the only place that uses it. */
const stay = (top: number) => Platform.select({ web: { position: 'sticky', top } as unknown as ViewStyle, default: {} });
const edge = 24;
export const r = StyleSheet.create({
  page: { flex: 1 },
  over: { zIndex: 10 },
  center: { alignItems: 'center', justifyContent: 'center' },
  gone: { paddingHorizontal: edge, gap: 18 },
  /* strip */
  strip: { minHeight: reading.strip - 12, flexDirection: 'row', alignItems: 'center', paddingLeft: 10, paddingRight: 8 },
  stripLift: { shadowOpacity: 1, shadowRadius: 12, shadowOffset: { width: 0, height: 3 } },
  stripLine: { paddingHorizontal: edge, paddingBottom: 8 },
  where: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 8, paddingHorizontal: 6 },
  sizer: { flexDirection: 'row' },
  sizerKey: { width: 46, height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 1 },
  panel: { position: 'absolute', left: 10, right: 10, borderRadius: round.sheet, paddingHorizontal: 10, paddingVertical: 12, shadowOpacity: 1, shadowRadius: 26, shadowOffset: { width: 0, height: 10 } },
  /* contents */
  entry: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 14, paddingVertical: 9 },
  entryTick: { width: 20, height: 20 },
  entryLight: { position: 'absolute', left: 0, right: 0, top: 0, borderRadius: 16 },
  /* opening */
  opening: { paddingHorizontal: edge, paddingTop: 12, gap: 14 },
  title: { transformOrigin: 'top left' },
  byline: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 20 },
  /* text */
  text: { paddingHorizontal: edge },
  section: { paddingTop: 34, gap: 16 }, sectionFirst: { paddingTop: 18 },
  list: { marginHorizontal: -10, borderRadius: round.tile, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 10, marginTop: 4 },
  listHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 12, marginBottom: 6 },
  tick: { flexDirection: 'row', gap: 14, minHeight: 58, alignItems: 'flex-start', paddingVertical: 10 },
  box: { width: 30, height: 30, marginTop: 1, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  boxFill: { position: 'absolute', top: -2, right: -2, bottom: -2, left: -2, borderRadius: 10 },
  finish: { marginTop: 40, paddingHorizontal: edge, gap: 6 }, finishRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  finishMark: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  finishWords: { flex: 1, gap: 2 },
  /* after the text */
  after: { paddingHorizontal: edge, paddingTop: 34, gap: 8 },
  foot: { paddingBottom: 56 },
  people: { marginTop: 40, marginHorizontal: 12, borderRadius: round.sheet, overflow: cut, paddingTop: 24, paddingBottom: 20, gap: 8 },
  peopleHead: { paddingHorizontal: 20 },
  peopleRow: { paddingHorizontal: 12, gap: 6 },
  person: { width: 144 }, personRoom: { height: 184 }, personWords: { paddingHorizontal: 8 },
  next: { paddingTop: 40, gap: 12 },
  nextHead: { paddingHorizontal: edge },
  /* coming back */
  back: { position: 'absolute', left: 12, right: 12, zIndex: 9 },
  backCard: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 20, paddingRight: 8, paddingVertical: 10, minHeight: 68, borderRadius: round.tile, shadowOpacity: 1, shadowRadius: 20, shadowOffset: { width: 0, height: 6 } },
  /* website */
  siteBody: { flexDirection: 'row', gap: 72, width: '100%', maxWidth: 1200, alignSelf: 'center', paddingHorizontal: 40, alignItems: 'flex-start', paddingTop: 26 },
  siteRail: { width: 292, gap: 22 }, siteStay: stay(26), siteStayTop: stay(0),
  siteRailInset: { marginLeft: -14 }, siteTools: { gap: 14, alignItems: 'flex-start' },
  siteRailLine: { paddingRight: 14 },
  siteText: { flex: 1 }, siteCentred: { marginHorizontal: 'auto' },
  siteOpening: { paddingTop: 0, paddingHorizontal: 0, gap: 20, marginBottom: 14 }, sitePlain: { paddingHorizontal: 0 },
  siteStrip: { width: '100%', maxWidth: 660, alignSelf: 'center' }, sitePanel: { maxWidth: 640, marginHorizontal: 'auto' },
  siteWide: { width: '100%', maxWidth: 1120, alignSelf: 'center', marginHorizontal: 'auto', marginTop: 64, borderRadius: 34, paddingHorizontal: 30, paddingVertical: 34 },
  sitePerson: { width: 214 }, sitePersonRoom: { height: 270 },
  siteWideRow: { flexDirection: 'row', alignItems: 'center', gap: 24 }, siteWideHead: { flex: 1, minWidth: 200, gap: 10, paddingLeft: 18 }, siteWidePeople: { flexGrow: 0, flexShrink: 1 },
  siteNext: { width: '100%', maxWidth: 1200, alignSelf: 'center', paddingHorizontal: 40, paddingTop: 60, paddingBottom: 90, gap: 24 },
  siteNextRow: { flexDirection: 'row', gap: 48 },
});
/** The two letters of the text size control. */
export const letters = { down: { fontSize: 17, lineHeight: 26 }, up: { fontSize: 25, lineHeight: 30 } };
