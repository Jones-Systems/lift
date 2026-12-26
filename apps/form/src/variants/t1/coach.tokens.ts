import { StyleSheet } from 'react-native';
import { c, font, sp } from './tokens';

export const coach = StyleSheet.create({
  fill: { flex: 1 },
  page: { paddingBottom: sp.xl },
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: sp.gutter, minHeight: 142 },
  headShort: { minHeight: 104 },
  headWords: { flex: 1, paddingTop: 14, gap: 4, zIndex: 1 },
  art: { width: 168, marginRight: -18, marginTop: -6 },
  thread: { paddingHorizontal: sp.gutter, gap: 22, paddingTop: sp.s },
  letter: { flexDirection: 'row', gap: 12, paddingRight: 18 },
  letterMark: { width: 24, paddingTop: 3 },
  letterWords: { flex: 1, gap: 14, alignItems: 'flex-start' },
  mine: { alignSelf: 'flex-end', maxWidth: '82%', backgroundColor: c.butter, paddingVertical: 14, paddingHorizontal: 20, borderTopLeftRadius: 28, borderTopRightRadius: 26, borderBottomLeftRadius: 30, borderBottomRightRadius: 6 },
  taken: { flexDirection: 'row', gap: 8, alignItems: 'center', minHeight: 48 },
  penRow: { height: 27, justifyContent: 'center' },
  foot: { paddingTop: 6, backgroundColor: c.paper },
  openers: { gap: 10, paddingHorizontal: sp.gutter, paddingBottom: 10, alignItems: 'center' },
  opener: { minHeight: 48, borderRadius: 24, paddingHorizontal: 18, justifyContent: 'center', backgroundColor: c.wash },
  openerPressed: { backgroundColor: c.butter },
  slips: { gap: 10, paddingTop: 2, alignItems: 'flex-start' },
  slip: { maxWidth: '100%' },
  slipPaper: { minHeight: 56, borderTopLeftRadius: 30, borderTopRightRadius: 24, borderBottomLeftRadius: 22, borderBottomRightRadius: 32, paddingHorizontal: 22, paddingVertical: 12 },
  box: { marginHorizontal: sp.l, marginBottom: 8, minHeight: 58, borderRadius: 29, backgroundColor: c.page, flexDirection: 'row', alignItems: 'flex-end', paddingLeft: 22, paddingRight: 5, paddingVertical: 4, gap: 8, boxShadow: '0 3px 14px rgba(34,48,42,0.10)' },
  input: { flex: 1, minWidth: 0, fontFamily: font.body, color: c.ink, paddingVertical: 13, maxHeight: 130 },
  send: { backgroundColor: c.green },
  sendIdle: { backgroundColor: c.sage },
});
export const inputType = { fontSize: 18, lineHeight: 24 } as const;
export const ink = { placeholder: c.soft } as const;
export const cup = { steam: c.sageDeep, table: c.sage, cup: c.page, tea: c.clay, saucer: c.butter, sun: c.butter, note: c.page, line: c.leafLight, leaf: c.leaf } as const;
export const slipTint = [c.blush, c.sage, c.butter, c.sky] as const;
export const slipTilt = ['-1.1deg', '0.9deg', '-0.6deg', '1.2deg'] as const;
