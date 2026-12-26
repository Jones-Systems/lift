import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import { space } from '../theme.tokens';

/** Sized for a comfortable 34 to 38 letters a line on a phone, and about 66 on the website. */
export const reading = { text: { size: 20, line: 31 }, lede: { size: 19, line: 27 }, strip: 56, line: 0.42, wide: 1000 };
export const band = { share: 0.155, least: 88, most: 150, site: 330, siteSmall: 230, ratio: 320 / 220, /** How far the pieces stand down behind the hill. */ sink: 0.09 };
/** Only a browser can hold a column still beside a moving page. The website is the only place that uses it. */
const stay = Platform.select({ web: { position: 'sticky', top: 0 } as unknown as ViewStyle, default: {} });
export const r = StyleSheet.create({
  page: { flex: 1 },
  over: { zIndex: 10 },
  center: { alignItems: 'center', justifyContent: 'center' },
  still: { flexShrink: 0 },
  lit: { borderRadius: 8 },
  /* strip */
  strip: { minHeight: reading.strip, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  vine: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 7, paddingHorizontal: 4 },
  edge: { top: '99%', bottom: -11 },
  panel: { position: 'absolute', left: 8, right: 8, paddingHorizontal: 14, paddingTop: 20, paddingBottom: 26 },
  panelShade: { top: 6, bottom: -6, left: -3, right: -3 },
  sizes: { flexDirection: 'row', gap: 10 },
  size: { minHeight: 92, alignItems: 'center', justifyContent: 'center', gap: 2 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingRight: 12 },
  entryLeaf: { width: 34, alignItems: 'center' },
  entryMark: { top: 1, bottom: 1, left: -4, right: 0 },
  /* opening */
  opening: { zIndex: 1 },
  bandPaper: { position: 'absolute', left: 0, right: 0, top: 0, height: '50%' },
  bandArt: { alignItems: 'center', justifyContent: 'flex-end' },
  words: { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 26, gap: 10 },
  tight: { paddingTop: 12, paddingBottom: 24, gap: 6 },
  groundUp: { top: -26 },
  /* text */
  text: { paddingHorizontal: 22, paddingTop: 10 },
  section: { paddingTop: 22, gap: 16 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  piece: { width: 44, height: 44 },
  list: { marginHorizontal: -8, paddingHorizontal: 20, paddingTop: 26, paddingBottom: 22, gap: 4 },
  tick: { flexDirection: 'row', gap: 14, minHeight: 56, alignItems: 'center', paddingVertical: 7 },
  box: { width: 36, height: 36 }, boxInside: { top: 3, right: 3, bottom: 3, left: 3 },
  finish: { marginTop: 40, marginHorizontal: 8, paddingHorizontal: 22, paddingVertical: 24, flexDirection: 'row', alignItems: 'center', gap: 18 },
  finishWords: { gap: 5 },
  /* after the text */
  after: { paddingHorizontal: 22, paddingTop: 34, gap: 12 },
  foot: { paddingBottom: 44 },
  people: { flexDirection: 'row', gap: 6 },
  person: { height: 128 }, personPaper: { top: 14, bottom: 2, left: 4, right: 4 },
  next: { paddingHorizontal: space.edge, paddingTop: 34, gap: 12 },
  /* coming back */
  tab: { position: 'absolute', left: 12, right: 12, zIndex: 9 },
  tabInner: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 22, paddingRight: 8, paddingVertical: 12, minHeight: 72 },
  /* website */
  siteEdge: { top: '99%', bottom: -22 },
  siteOpening: { flexDirection: 'row', alignItems: 'center', gap: 40, paddingHorizontal: 40, paddingTop: 30, paddingBottom: 46, width: '100%', maxWidth: 1180, alignSelf: 'center' },
  siteWords: { flex: 1.1, gap: 16 },
  siteArt: { flex: 1, alignItems: 'center' },
  siteBody: { flexDirection: 'row', gap: 56, width: '100%', maxWidth: 1180, alignSelf: 'center', paddingHorizontal: 40, alignItems: 'flex-start' },
  siteRail: { width: 270, paddingTop: 34, gap: 18 }, siteStay: stay,
  siteStrip: { width: '100%', maxWidth: 650, alignSelf: 'center', paddingHorizontal: 14 }, sitePanel: { left: 0, right: 0, maxWidth: 650, marginHorizontal: 'auto', paddingHorizontal: 26 },
  siteGap: { height: 26 },
  siteText: { flex: 1, maxWidth: 650 },
  siteCentred: { marginHorizontal: 'auto' },
  siteNext: { width: '100%', maxWidth: 1180, alignSelf: 'center', paddingHorizontal: 40, paddingTop: 46, paddingBottom: 90, gap: 20 },
  siteBar: { minHeight: 60 },
});
/** Each choice is shown at its own size, whatever the setting is now. */
export const sizes = [{ fontSize: 20, lineHeight: 30 }, { fontSize: 25, lineHeight: 34 }, { fontSize: 31, lineHeight: 38 }];
