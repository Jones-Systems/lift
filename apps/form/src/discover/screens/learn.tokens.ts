import { Platform, StyleSheet, type TextStyle } from 'react-native';
import { cut } from '../shell.tokens';
import { round, space } from '../theme.tokens';

/** The field draws its own ring, so the browser's square one stays away. */
const ringless = Platform.select({ web: { outlineStyle: 'none' } as unknown as TextStyle, default: {} });
const edge = 24;
export const k = StyleSheet.create({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  shrink: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  clip: { overflow: cut },
  /* page */
  page: { flex: 1 },
  scroll: { paddingBottom: space.bar + space.coach + 44 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56, paddingLeft: 12, paddingRight: 14 },
  field: { flex: 1, minHeight: 52, borderRadius: 26, borderWidth: 2, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, gap: 8 },
  input: { flex: 1, minHeight: 48, ...ringless },
  topicBand: { flexGrow: 0, marginTop: 18, marginBottom: 4 },
  topics: { paddingHorizontal: 16 },
  topicRow: { flexWrap: 'nowrap', maxWidth: 2000 },
  /* the one to read now */
  lead: { marginHorizontal: 12, marginTop: 8 },
  leadCard: { borderRadius: round.sheet, overflow: cut, paddingHorizontal: 24, paddingTop: 22, paddingBottom: 22, gap: 10 },
  leadGo: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 16, rowGap: 10, marginTop: 8 },
  go: { minHeight: 50, borderRadius: round.control, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', gap: 8 },
  place: { gap: 8, marginTop: 6 },
  /* the rest */
  list: { paddingTop: 22, gap: 30 },
  open: { paddingHorizontal: edge, gap: 7 },
  pair: { flexDirection: 'row', gap: 10, paddingHorizontal: 12, alignItems: 'stretch' },
  stack: { flexDirection: 'column' },
  wide: { flex: 1.22 }, narrow: { flex: 1 }, whole: { flexGrow: 1 },
  panel: { flexGrow: 1, borderRadius: round.tile, padding: 18, gap: 16, justifyContent: 'space-between' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 24 },
  metaLine: { width: 44 },
  track: { height: 4, borderRadius: 2, overflow: cut },
  trackFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 2, transformOrigin: 'left' },
  segments: { flexDirection: 'row', gap: 4 },
  segment: { flex: 1 },
  /* links */
  source: { flexDirection: 'row', gap: 10, minHeight: 48, alignItems: 'center', paddingVertical: 5 },
  sourceIcon: { width: 24, alignItems: 'center' },
  underline: { textDecorationLine: 'underline' },
  /* why movement matters */
  quick: { marginTop: 40, marginHorizontal: 12, borderRadius: round.sheet, overflow: cut, paddingHorizontal: 22, paddingTop: 26, paddingBottom: 22, gap: 6 },
  quickOnly: { marginTop: 18 },
  quickHead: { gap: 4, marginBottom: 8 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 13, minHeight: 56 },
  noteWords: { flex: 1, gap: 3 },
  noteMark: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  noteOpen: { gap: 8, paddingBottom: 16, paddingRight: 8 },
  care: { marginTop: 10 },
  /* search */
  results: { paddingHorizontal: edge, paddingTop: 18, gap: 24, minHeight: 320 },
  hit: { gap: 4, minHeight: 60 },
  none: { gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  /* website */
  siteHead: { flexDirection: 'row', alignItems: 'center', gap: 30, paddingHorizontal: 40, minHeight: 80, width: '100%', maxWidth: 1200, alignSelf: 'center' },
  siteWord: { minHeight: 48, justifyContent: 'center' }, siteName: { fontSize: 31, lineHeight: 40 },
  siteLink: { minHeight: 48 }, siteNav: { gap: 26 },
  siteMark: { height: 3, borderRadius: 2, position: 'absolute', left: 0, right: 0, bottom: 5 },
  siteBody: { width: '100%', maxWidth: 1200, alignSelf: 'center', paddingHorizontal: 40, paddingBottom: 90, gap: 34 },
  siteIntro: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20, marginTop: 22 },
  siteIntroWords: { flex: 1, minWidth: 340, gap: 6 },
  siteSearch: { width: 330, flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
  siteTop: { flexDirection: 'row', gap: 48, alignItems: 'stretch' },
  siteLead: { flex: 1.75 }, siteLeadCard: { flexGrow: 1, borderRadius: 34, overflow: cut, paddingHorizontal: 44, paddingTop: 40, paddingBottom: 40, gap: 16 },
  siteAside: { flex: 1, gap: 34, justifyContent: 'center' },
  siteRow: { flexDirection: 'row', gap: 48, alignItems: 'flex-start' },
  siteItem: { gap: 9 },
  siteQuick: { flexDirection: 'row', gap: 56, borderRadius: 34, overflow: cut, paddingHorizontal: 44, paddingVertical: 40, marginTop: 14 },
  siteQuickHead: { flex: 1, gap: 12 }, siteQuickList: { flex: 1.9 },
  siteStack: { gap: 44 }, siteAsideWide: { flexDirection: 'row', gap: 40 },
  lit: { borderRadius: 8, marginHorizontal: -8, paddingHorizontal: 8 },
  siteResults: { maxWidth: 760, paddingHorizontal: 0 },
});
/** Headline sizes for reading. They grow a little less than the text does with the reader's setting. */
export const titles = {
  hero: { size: 50, line: 57 }, page: { size: 36, line: 42 }, lead: { size: 30, line: 37 }, big: { size: 25, line: 31 },
  section: { size: 23, line: 30 }, item: { size: 21, line: 27 }, small: { size: 18.5, line: 25 },
} as const;
/** Text for reading at length. About 38 letters a line on a phone and 62 on the website. */
export const passages = { text: { size: 19, line: 31 }, lede: { size: 19, line: 29 }, wide: { size: 21, line: 33 } } as const;
/** The three lines that stand for a list of sections. */
export const listMark = 'M9 6.500h11M9 12h11M9 17.500h11M4.500 6.500h.01M4.500 12h.01M4.500 17.500h.01';
export const travelAlong = 46;
