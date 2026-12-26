import { StyleSheet } from 'react-native';
import { c, sp } from './tokens';

export const shell = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.night, overflow: 'hidden' },
  fill: { flex: 1 },
  dockRow: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', zIndex: 20 },
  dockFade: { position: 'absolute', left: 0, right: 0, bottom: 0, top: -4 },
  dock: { flexDirection: 'row', height: 66, borderRadius: 33, backgroundColor: c.lift, padding: 6, boxShadow: '0 12px 36px rgba(0,0,0,0.5)' },
  tab: { width: 68, height: 54, alignItems: 'center', justifyContent: 'center', gap: 1 },
  blob: { position: 'absolute', left: 6, top: 6, width: 68, height: 54, borderRadius: 27, backgroundColor: c.lift3 },
  notice: { position: 'absolute', alignSelf: 'center', maxWidth: 360, zIndex: 30, minHeight: 52, borderRadius: 26, backgroundColor: c.ink, flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, gap: sp.s, boxShadow: '0 10px 34px rgba(0,0,0,0.5)' },
  noticeText: { flexShrink: 1, paddingVertical: 12 },
  noticeAction: { minHeight: 44, minWidth: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, backgroundColor: c.lift2 },
  noticePad: { width: 12 },
});
/** Room a scrolling screen leaves under its content so the floating dock never covers the last thing on it. */
export const dockRoom = 92;
export const dock = { tab: 68, side: 6, lift: 6, above: 76 } as const;
