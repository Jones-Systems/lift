// The web preview's clock, signal icons and home bar, drawn clear so a theme's own scenery reaches the top edge.
import { Platform, StyleSheet, View } from 'react-native';
import { StatusGlyph } from '../../variants/a/art';
import { Txt } from '../../variants/a/primitives';
import { L, t } from '../../variants/a/theme';

const C = L.chrome;

export function ClearChrome({ ink, home }: { ink: string; /** Colour of the bar at the bottom edge. */ home: string }) {
  if (Platform.OS !== 'web') return null;
  return (
    <>
      <View testID="chrome-status" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.status}>
        <View style={s.side}><Txt role="bodyStrong" style={{ color: ink }}>9:41</Txt></View>
        <View style={s.side}><StatusGlyph name="signal" color={ink} /><StatusGlyph name="wifi" color={ink} /><StatusGlyph name="battery" color={ink} /></View>
      </View>
      <View pointerEvents="none" style={s.islandRow}><View style={s.island} /></View>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.homeRow}><View style={[s.home, { backgroundColor: home }]} /></View>
    </>
  );
}

const s = StyleSheet.create({
  status: { position: 'absolute', top: 0, left: 0, right: 0, height: C.statusBarHeight, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: C.statusSideInset },
  side: { width: C.statusTimeWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: C.statusIconGap },
  islandRow: { position: 'absolute', top: C.islandTop, left: 0, right: 0, alignItems: 'center' },
  island: { width: C.islandWidth, height: C.islandHeight, borderRadius: t.radius.capsule, backgroundColor: t.color.chrome.island },
  homeRow: { position: 'absolute', bottom: C.homeIndicatorBottom, left: 0, right: 0, alignItems: 'center' },
  home: { width: C.homeIndicatorWidth, height: C.homeIndicatorHeight, borderRadius: t.radius.capsule },
});
