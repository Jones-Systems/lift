import { Platform, StyleSheet } from 'react-native';

/** The preview draws the status bar a phone would. A short window is treated like a phone with no island. */
export const device = {
  tall: { top: 58, bottom: 26 },
  short: { top: 26, bottom: 6 },
  /** Below this window height the island and home bar would only waste room. */
  shortBelow: 760,
  /** The app column on web is capped at an iPhone 17's size (App.tsx), so a wide window never stretches a design. */
  column: { width: 402, height: 874 },
} as const;

export const deviceStyles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', zIndex: 60 },
  tall: { height: 54, paddingHorizontal: 30, paddingTop: 8 },
  short: { height: 26, paddingHorizontal: 18 },
  time: { fontSize: 15, fontWeight: '600', ...Platform.select({ web: { fontFamily: '-apple-system, system-ui, sans-serif' }, default: null }) },
  timeShort: { fontSize: 13 },
  glyphs: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  island: { position: 'absolute', top: 11, alignSelf: 'center', left: '50%', marginLeft: -59, width: 118, height: 34, borderRadius: 20, backgroundColor: '#000000' },
  above: { zIndex: 60 },
  homeRow: { position: 'absolute', left: 0, right: 0, bottom: 8, alignItems: 'center', zIndex: 60 },
  home: { width: 136, height: 5, borderRadius: 3 },
});
