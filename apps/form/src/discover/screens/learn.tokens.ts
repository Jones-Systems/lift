import { Platform, StyleSheet, type TextStyle } from 'react-native';
import { space } from '../theme.tokens';

/** The field draws its own ring, so the browser's square one stays away. */
const ringless = Platform.select({ web: { outlineStyle: 'none' } as unknown as TextStyle, default: {} });
export const k = StyleSheet.create({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  shrink: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  /* page */
  page: { flex: 1 },
  scroll: { paddingBottom: space.bar + space.coach + 44 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: space.edge },
  field: { flex: 1, minHeight: 50, borderRadius: 25, borderWidth: 2, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, gap: 8 },
  input: { flex: 1, minHeight: 46, ...ringless },
  chips: { paddingHorizontal: space.edge, gap: 8, paddingVertical: 4 },
  chipBand: { marginTop: 10, marginBottom: 12, flexGrow: 0 },
  /* the big cover */
  lead: { marginTop: 6, marginHorizontal: 12 },
  art: { alignItems: 'center', justifyContent: 'flex-end' },
  topSheet: { bottom: -8 },
  slip: { position: 'absolute', left: 4, top: 0, zIndex: 2, paddingHorizontal: 15, paddingVertical: 8, transform: [{ rotate: '-4deg' }] },
  leadWords: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 20, gap: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  /* the board */
  board: { paddingHorizontal: space.edge, gap: 22 },
  pair: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  wide: { flex: 1.22 }, narrow: { flex: 1 },
  low: { marginTop: 26 },
  cover: { gap: 8 },
  picture: { width: '100%', aspectRatio: 320 / 220 },
  coverWords: { gap: 3, paddingHorizontal: 4 },
  mark: { position: 'absolute', right: -4, top: -4, zIndex: 3 },
  band: { marginHorizontal: -8, flexDirection: 'row', alignItems: 'center' },
  bandArt: { width: '46%', aspectRatio: 320 / 220, marginVertical: -6 },
  bandWords: { flex: 1, gap: 6, paddingVertical: 24 },
  bandLeft: { paddingLeft: 24, paddingRight: 4 }, bandRight: { paddingRight: 22, paddingLeft: 6 },
  /* small paper things */
  vine: { flexDirection: 'row', justifyContent: 'space-evenly', height: 40, flex: 1 },
  smallVine: { width: 96, height: 32, flexDirection: 'row' },
  leaf: { width: 22, height: 40 },
  source: { flexDirection: 'row', gap: 10, minHeight: 48, alignItems: 'center', paddingVertical: 5 },
  sourceIcon: { width: 24, alignItems: 'center' },
  underline: { textDecorationLine: 'underline' },
  /* quick reads */
  quick: { marginTop: 34, gap: 10 },
  quickHead: { paddingHorizontal: space.edge, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
  quickRow: { paddingHorizontal: space.edge, gap: 10, paddingTop: 4 },
  quickSpread: { paddingHorizontal: space.edge, gap: 14 },
  noteRow: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
  noteSide: { width: 212 }, noteEven: { flex: 1 },
  noteInner: { flexGrow: 1, minHeight: 128, paddingHorizontal: 17, paddingTop: 16, paddingBottom: 38, gap: 6 },
  noteMore: { position: 'absolute', right: 13, bottom: 12 },
  noteOpen: { marginTop: -7, marginHorizontal: space.edge, paddingHorizontal: 20, paddingTop: 26, paddingBottom: 22, gap: 10 },
  noteOpenSpread: { marginHorizontal: 0 },
  care: { paddingHorizontal: space.edge, marginTop: 6 },
  /* search */
  results: { paddingHorizontal: space.edge, paddingTop: 14, gap: 16 },
  hit: { flexDirection: 'row', gap: 14, alignItems: 'center', minHeight: 72 },
  hitArt: { width: 96, aspectRatio: 320 / 220 },
  /* website */
  siteHead: { flexDirection: 'row', alignItems: 'center', gap: 34, paddingHorizontal: 40, minHeight: 76, width: '100%', maxWidth: 1180, alignSelf: 'center' },
  siteWord: { minHeight: 48, justifyContent: 'center' }, siteName: { fontSize: 32, lineHeight: 40 },
  siteLink: { minHeight: 48 },
  siteMark: { left: -14, right: -14, top: 4, bottom: 4 },
  siteBody: { width: '100%', maxWidth: 1180, alignSelf: 'center', paddingHorizontal: 40, paddingBottom: 90, gap: 36 },
  siteIntro: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20, marginTop: 14 },
  siteSearch: { width: 320, flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
  siteRow: { flexDirection: 'row', gap: 40, alignItems: 'center' }, siteLess: { flex: 1 }, siteMore: { flex: 1.8 },
  siteTop: { flexDirection: 'row', gap: 40, alignItems: 'flex-start' },
  siteLead: { flex: 1.9 }, siteAside: { flex: 1, gap: 26 },
  siteGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 36, rowGap: 34 },
  siteFoot: { paddingTop: 10, gap: 6 },
});
/** Heights that follow the window, so the first screen always holds more than the big cover. */
export const cover = { share: 0.225, least: 116, most: 214, site: 400, siteSmall: 280, ratio: 320 / 220, sink: 0.05 };
export const titles = {
  hero: { size: 46, line: 50 }, page: { size: 34, line: 38 }, lead: { size: 27, line: 31 }, section: { size: 24, line: 29 },
  cover: { size: 19, line: 23 }, small: { size: 18, line: 23 },
} as const;
export const sheets = {
  /** The upper half of a cover: cut on three sides, tucked under the ground. */
  top: 'M10 9 C60 1 128 10 196 4 S330 8 384 2 C399 3 392 30 396 58 S399 90 398 100 H2 C6 74 0 50 5 30 S0 11 10 9Z',
  /** The ground: a hill line above, a cut edge below. */
  base: 'M2 14 C44 2 92 6 146 12 S254 4 300 7 S374 13 398 6 C395 36 400 62 396 88 C394 98 340 95 276 98 S120 93 62 98 S8 98 5 90 C1 66 5 38 2 14Z',
  /** The ground when it runs off both sides of the page. */
  opening: 'M0 11 C50 1 104 5 160 9 S268 2 316 5 S378 9 400 5 V97 C352 92 300 99 238 96 S118 92 66 97 S16 98 0 95Z',
  strip: 'M8 22 C70 6 150 14 214 9 S340 14 390 8 C398 34 393 62 396 86 C340 98 262 90 188 95 S62 90 6 96 C2 70 8 48 8 22Z',
  band: 'M7 10 C74 2 150 8 220 4 S342 9 392 3 C399 30 393 64 397 92 C338 98 256 93 186 97 S58 93 4 97 C1 70 7 40 7 10Z',
  noteA: 'M10 5 C120 1 250 8 388 3 C396 30 392 66 396 94 C280 99 140 93 6 98 C3 66 8 34 10 5Z',
  noteB: 'M5 3 C130 8 262 1 394 6 C398 38 393 70 395 97 C270 93 134 99 8 95 C5 62 1 32 5 3Z',
  fold: 'M4 0 H396 C393 34 399 62 395 95 C300 100 210 93 128 98 S36 94 7 98 C2 62 7 32 4 0Z',
  /** Under the strip once the page has moved. */
  shelfEdge: 'M0 0 H400 V62 C340 92 300 48 238 74 S130 60 84 82 S22 60 0 78Z',
} as const;
/** The leaves along the reading vine, a small hand-cut disc with its tick, and a plain list. */
export const marks = {
  leafUp: 'M12 20C8 15.500 8.200 8 14.800 1.500C18 8.500 17 15.500 12 20Z', leafDown: 'M12 20C8 24.500 8.200 32 14.800 38.500C18 31.500 17 24.500 12 20Z',
  stem: 'M2 21C30 17.500 52 22 82 20S140 17.500 198 20',
  disc: 'M24 2.500C36 2 45.500 11.500 45.700 23.700C46 36 36.500 45.300 24.300 45.500C12 45.800 2.600 36.500 2.300 24.200C2 12 11.800 2.900 24 2.500Z', tick: 'M15 24.700 21.300 31 33.500 17.500',
  list: 'M9 6.500h11M9 12h11M9 17.500h11M4.500 6.500h.01M4.500 12h.01M4.500 17.500h.01',
};
export const mark = { small: 36, big: 76 };
