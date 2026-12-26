import { StyleSheet } from 'react-native';
import { dockRoom } from './shell.tokens';
import { c, font, sp } from './tokens';

export const coach = StyleSheet.create({
  fill: { flex: 1 },
  page: { paddingBottom: sp.l },
  head: { height: 196, paddingLeft: sp.gutter, justifyContent: 'center' },
  headShort: { height: 132 },
  headLarge: { height: 'auto', paddingVertical: sp.l },
  headWords: { width: 200, gap: 6 },
  headWordsLarge: { width: '100%', paddingRight: sp.gutter },
  orb: { position: 'absolute', right: -44, top: -14, width: 250, height: 250 },
  orbShort: { top: -30, right: -66 },
  halo: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  thread: { paddingHorizontal: sp.gutter, gap: 16 },
  theirs: { alignSelf: 'flex-start', maxWidth: '90%', gap: 12, alignItems: 'flex-start' },
  theirBubble: { backgroundColor: c.lift, borderRadius: 28, borderTopLeftRadius: 8, paddingVertical: 15, paddingHorizontal: 20 },
  mine: { alignSelf: 'flex-end', maxWidth: '84%', backgroundColor: c.lilac, borderRadius: 28, borderBottomRightRadius: 8, paddingVertical: 14, paddingHorizontal: 20 },
  offer: { backgroundColor: c.limeWash },
  taken: { flexDirection: 'row', gap: 8, alignItems: 'center', minHeight: 48, paddingHorizontal: 6 },
  dots: { flexDirection: 'row', gap: 8, height: 24, alignItems: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.lilac },
  foot: { paddingTop: 6 },
  openers: { gap: 10, paddingHorizontal: sp.gutter, paddingBottom: 12 },
  opener: { minHeight: 48, borderRadius: 24, paddingHorizontal: 18, justifyContent: 'center', backgroundColor: c.lift2 },
  openerBig: { minHeight: 56, borderRadius: 28, paddingHorizontal: 22, paddingVertical: 12, backgroundColor: c.lilacWash },
  starters: { gap: 10, alignItems: 'flex-end', paddingVertical: 4 },
  starterOut: { maxWidth: '100%' },
  starterIn: { maxWidth: '100%', marginRight: 26 },
  box: { marginHorizontal: sp.l, minHeight: 60, borderRadius: 30, backgroundColor: c.ink, flexDirection: 'row', alignItems: 'flex-end', paddingLeft: 24, paddingRight: 5, paddingVertical: 5, gap: 8 },
  input: { flex: 1, minWidth: 0, fontFamily: font.regular, color: c.night, paddingVertical: 13, maxHeight: 130 },
  aboveDock: { height: dockRoom },
});
export const inputType = { fontSize: 17, lineHeight: 24 } as const;
export const orb = { core: c.lilac, warm: c.peach, cool: c.aqua, spark: c.ink, placeholder: '#5C665B' } as const;
