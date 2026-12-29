import { StyleSheet } from 'react-native';
import { round } from '../theme.tokens';

/** Numbers the page works out its first screen from. */
export const size = {
  edge: 20, top: 10, bar: 68,
  /** What has to fit under the person on the first screen: the reminder around
   * its two lines, the tools, and the button at the foot. */
  cue: 60, cueShort: 32, foot: 88, tools: 58,
  /** For planning the height of the name and facts before they are drawn. */
  letter: 8, factLeast: 66, factGap: 20, factName: 24, aboutPad: 14,
  settle: 560,
  least: 186, most: 408, /** Someone on the floor needs less height than this part of the phone. */ low: 0.35,
  /** How far they start below the top. Heads may reach up between the two buttons there. */
  down: 14, downLow: 40,
  /** A phone shorter than this puts the tools beside the person, as pictures. */
  short: 720, rail: 52,
  icon: 22, small: 18, back: 15, slide: 24, dim: 60, /** The name has scrolled away once this much more has gone. */ gone: 40,
  pair: 176, step: 118, stepLow: 92, stepLowWide: 136, stepWide: 112, stepLarge: 88,
} as const;

export const m = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 },
  cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  scroll: { paddingBottom: size.foot + 30 },
  lost: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 30 },
  /* the person */
  hero: { zIndex: 1 }, over: { zIndex: 8 },
  glow: { position: 'absolute', left: 0, right: 0 },
  stage: { transformOrigin: 'top left' },
  pan: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, touchAction: 'pan-y' } as object,
  bar: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: size.edge - 8, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 6, zIndex: 7 },
  barName: { flex: 1 },
  /* The words about saving sit beside the heart, where the name is once the person has scrolled away. */
  heart: { width: 46, height: 48 }, heartHang: { position: 'absolute', top: 1, right: 0 },
  beside: { position: 'absolute', top: 1, right: 50 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 8, paddingHorizontal: size.edge - 6, paddingTop: 8 },
  toolsRail: { position: 'absolute', right: size.edge - 10, flexDirection: 'column', paddingHorizontal: 0, paddingTop: 0 },
  tool: { minHeight: 48, minWidth: 48, paddingHorizontal: 16, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  toolBare: { paddingHorizontal: 0 },
  /* name and facts, straight on the ground */
  about: { paddingHorizontal: size.edge, paddingTop: 14, gap: 3 },
  aboutShort: { paddingTop: 4 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 6, paddingTop: 8 },
  fact: { flexShrink: 1 },
  factName: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 24 },
  /* one reminder at a time */
  cue: { paddingHorizontal: size.edge, paddingTop: 18, gap: 8 },
  cueShort: { paddingTop: 12, gap: 5 },
  cueRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  /* The next words slide in from under the edge. The bottom of a g or a y needs a little more than its line. */
  cueClip: { overflow: 'hidden', paddingBottom: 6, marginBottom: -6 },
  cueWords: { flex: 1, justifyContent: 'center' },
  marks: { flexDirection: 'row', gap: 6 },
  mark: { width: 30, height: 4, borderRadius: 2 },
  markLight: { borderRadius: 2 },
  works: { flexDirection: 'row', alignItems: 'baseline', gap: 9 },
  hot: { width: 12, height: 12, borderRadius: 6 },
  /* below the first screen */
  block: { paddingHorizontal: size.edge, paddingTop: 38, gap: 16 },
  tight: { gap: 4 },
  how: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  howArt: { width: size.stepWide, height: size.step, borderRadius: round.tile, overflow: 'hidden' },
  howArtLow: { width: size.stepLowWide, height: size.stepLow },
  /* With large text the words get most of the row. */
  howArtLarge: { width: size.stepLarge, height: size.stepLarge },
  howWords: { flex: 1, gap: 2 },
  muscles: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  musclesLarge: { flexDirection: 'column', alignItems: 'stretch' }, muscleArtLarge: { flex: 0 }, muscleWordsLarge: { flex: 0 },
  muscleArt: { flex: 1, height: 216, borderRadius: round.tile, overflow: 'hidden' },
  muscleWords: { flex: 1, gap: 14 },
  /* the easier and the harder one */
  pair: { flexDirection: 'row', gap: 12 }, pairLarge: { gap: 20 },
  neighbour: { flex: 1 },
  neighbourAlone: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  neighbourArt: { height: size.pair, borderRadius: round.tile, overflow: 'hidden' },
  neighbourArtAlone: { flex: 1.15 }, neighbourArtLarge: { flex: 0, width: 112, height: 132 },
  neighbourWords: { paddingTop: 9, paddingHorizontal: 5, gap: 2 },
  neighbourWordsAlone: { flex: 1, paddingTop: 0, paddingHorizontal: 0 },
  way: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  read: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14 },
  reads: { gap: 6 },
  /* the one big action */
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: size.edge, paddingTop: 26, gap: 7, zIndex: 6 },
  footShort: { paddingTop: 16 },
});
