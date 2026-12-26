import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

export const pause = StyleSheet.create({
  fill: { flex: 1 },
  /** The studio with its lights turned down; the small ring still glows in the corner. */
  dim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  body: { flexGrow: 1, paddingHorizontal: sp.gutter, paddingTop: sp.xl, paddingBottom: sp.m, gap: sp.l },
  head: { minHeight: 132, justifyContent: 'center', gap: sp.xs, paddingRight: 128 },
  headLarge: { gap: sp.xs },
  openers: { gap: sp.s, alignItems: 'flex-start' },
  opener: { minHeight: 52, borderRadius: 26, paddingHorizontal: 20, paddingVertical: 10, backgroundColor: c.aquaWash, justifyContent: 'center' },
  openerSecond: { marginLeft: 28 },
  talk: { gap: sp.s },
  mine: { alignSelf: 'flex-end', maxWidth: '86%', borderRadius: 24, borderBottomRightRadius: 8, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: c.lift2 },
  theirs: { alignSelf: 'flex-start', maxWidth: '94%', borderRadius: 26, borderBottomLeftRadius: 8, paddingHorizontal: 18, paddingVertical: 14, backgroundColor: c.aquaWash, gap: sp.m },
  dots: { flexDirection: 'row', gap: 7, paddingVertical: 8 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: c.aqua },
  offer: { alignSelf: 'flex-start', minHeight: 50, borderRadius: 25, paddingHorizontal: 20, paddingVertical: 10, backgroundColor: c.aqua, justifyContent: 'center' },
  others: { flexDirection: 'row', justifyContent: 'space-between', gap: sp.s, marginTop: 'auto' },
  othersLarge: { gap: sp.xs },
  other: { width: 104, alignItems: 'center', gap: 6, minHeight: 92 },
  otherLarge: { flexDirection: 'row', alignItems: 'center', gap: sp.m, minHeight: 64 },
  otherIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: c.lift2 },
  foot: { paddingHorizontal: sp.gutter, gap: 10, paddingTop: sp.s },
  field: { minHeight: 54, borderRadius: 27, backgroundColor: c.lift, flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 4 },
  input: { flex: 1, minHeight: 54, paddingVertical: 14, color: c.ink },
  send: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: c.lift3 },
  sendOn: { backgroundColor: c.aqua },
  sheet: { paddingHorizontal: sp.gutter, gap: sp.m },
  swap: { flexDirection: 'row', alignItems: 'center', gap: sp.m, minHeight: 104 },
  swapEven: { marginLeft: 26 },
  swapSpot: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: c.lift2 },
  swapText: { flexShrink: 1, flexGrow: 1 },
});
export const pauseColors = { placeholder: c.soft, cursor: c.aqua, dotBeat: 420 } as const;
