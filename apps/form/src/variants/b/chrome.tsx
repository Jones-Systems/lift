// Simulated device chrome for web previews (R1). A web preview stands in for the reference phone, so it shows what
// the package's renders show in the safe areas: 9:41, the island, signal, battery and the home indicator, every
// value a layout.deviceChrome or color.device token. On a device the system draws the real ones, so native renders
// nothing here and the app never implements a status bar.
import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { t, Txt } from './theme';

const D = t.layout.deviceChrome;
const ink = t.color.device.glyph;
const hidden = { accessible: false, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
const IS_WEB = Platform.OS === 'web';

// Glyph geometry in each glyph's own token box (signal 18 × 12, battery 27 × 13).
const BAR_WIDTH = 3;
const BAR_STEP = 5;
const BAR_HEIGHTS = [4, 7, 10, 12] as const;
const BATTERY_NUB = 2;
const BATTERY_INSET = 2;

function Signal() {
  return (
    <Svg width={D.signalWidth} height={D.signalHeight} viewBox={`0 0 ${D.signalWidth} ${D.signalHeight}`} fill={ink}>
      {BAR_HEIGHTS.map((height, i) => (
        <Rect key={height} x={i * BAR_STEP} y={D.signalHeight - height} width={BAR_WIDTH} height={height} rx={t.stroke.control} />
      ))}
    </Svg>
  );
}

function Battery() {
  const body = D.batteryWidth - BATTERY_NUB - t.stroke.control;
  const half = t.stroke.control / 2;
  return (
    <Svg width={D.batteryWidth} height={D.batteryHeight} viewBox={`0 0 ${D.batteryWidth} ${D.batteryHeight}`} fill="none">
      <Rect x={half} y={half} width={body - t.stroke.control} height={D.batteryHeight - t.stroke.control} rx={D.batteryRadius} stroke={ink} strokeWidth={t.stroke.control} />
      <Rect x={BATTERY_INSET} y={BATTERY_INSET} width={body - BATTERY_INSET * 2} height={D.batteryHeight - BATTERY_INSET * 2} rx={D.batteryRadius - BATTERY_INSET} fill={ink} />
      <Path d={`M${D.batteryWidth - half * 2} ${D.batteryHeight / 2 - BATTERY_NUB}v${BATTERY_NUB * 2}`} stroke={ink} strokeWidth={t.stroke.active} strokeLinecap="round" />
    </Svg>
  );
}

/**
 * The status row over the top safe area. The clock and the glyphs are each centered in the space beside the island,
 * as on the phone, and the island keeps its width in the row: a 320 pt frame narrows the two sides instead of
 * sliding the clock or the battery under it.
 */
export function StatusChrome() {
  if (!IS_WEB) return null;
  return (
    <View testID="b.chrome.status" {...hidden} style={s.status}>
      <View style={s.row}>
        <View style={s.side}><Txt type="statusTime" numberOfLines={1} style={s.ink}>9:41</Txt></View>
        <View style={s.islandSlot} />
        <View style={[s.side, s.glyphs]}><Signal /><Battery /></View>
      </View>
      <View style={s.island} />
    </View>
  );
}

/** The home indicator over the bottom safe area. */
export function HomeChrome() {
  if (!IS_WEB) return null;
  return (
    <View testID="b.chrome.home" {...hidden} style={s.home}>
      <View style={s.homeIndicator} />
    </View>
  );
}

const s = StyleSheet.create({
  status: { position: 'absolute', top: 0, left: 0, right: 0, height: t.layout.screen.safeTop, pointerEvents: 'none' },
  row: {
    position: 'absolute', top: D.statusRowTop, left: 0, right: 0, height: D.statusRowHeight,
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: D.statusSidePadding,
  },
  side: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  glyphs: { flexDirection: 'row', gap: D.statusIconGap },
  ink: { color: ink },
  islandSlot: { width: D.islandWidth },
  island: {
    position: 'absolute', top: D.islandTop, alignSelf: 'center', width: D.islandWidth, height: D.islandHeight,
    borderRadius: D.islandRadius, backgroundColor: t.color.device.island,
  },
  home: { position: 'absolute', left: 0, right: 0, bottom: D.homeIndicatorBottom, alignItems: 'center', pointerEvents: 'none' },
  homeIndicator: {
    width: D.homeIndicatorWidth, height: D.homeIndicatorHeight, borderRadius: D.homeIndicatorRadius,
    backgroundColor: t.color.device.homeIndicator,
  },
});
