// One big page of a wall calendar with the day on it, and the reminder bell hanging from its corner. The bell swings when a
// time is chosen.
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Thing } from '../art/Thing';
import { Say, useLook } from '../look';
import { Settle } from '../parts';
import { focus, measure as M } from '../tokens';
import { Big } from './bits';
import { ready as R } from './plantokens';

export function Calendar({ band, day, line, bell, ring }: { band: string; day: string; line: string; bell: boolean; ring: unknown }) {
  const look = useLook();
  const { c, light, still } = look;
  const paper = light === 'evening' ? c.page.sky : c.tile;
  const swing = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!still) swing.value = withSequence(withTiming(R.swing, { duration: 120 }), withTiming(-R.swing, { duration: 190 }), withSpring(0, focus.hop));
  }, [ring, still, swing]);
  const motion = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value}deg` }] }));
  const edge = { borderColor: c.edge, borderWidth: c.edgeWidth };
  return (
    <View style={[s.all, { width: look.width * R.calendar }]} accessible accessibilityRole="header" accessibilityLabel={`${band} ${day}. ${line}`} testID="ets-calendar">
      <View style={[s.back, edge, { backgroundColor: light === 'clear' ? c.tile : c.page.peach }]} />
      <View style={[s.sheet, edge, { backgroundColor: paper }]}>
        <View style={[s.band, { backgroundColor: c.action }]}><Say role="strong" align="center" color={c.onAction}>{band}</Say></View>
        <View style={s.words}>
          <Settle key={day}><Big k={R.calDay} align="center" color={light === 'evening' ? c.ink : c.tileInk}>{day}</Big></Settle>
          <Settle key={line} from={1.12}><Say role="strong" align="center" color={light === 'evening' ? c.ink : c.tileInk} accessibilityLiveRegion="polite">{line}</Say></Settle>
        </View>
      </View>
      {(['left', 'right'] as const).map((side) => <View key={side} style={[s.hole, s[side], { backgroundColor: c.ink }]} />)}
      {bell ? <Reanimated.View pointerEvents="none" style={[s.bell, look.roomy ? s.high : s.low, motion]}><Thing name="bell" size={look.roomy ? R.bellSmall : R.bellHang} /></Reanimated.View> : null}
    </View>
  );
}

const s = StyleSheet.create({
  all: { alignSelf: 'center', marginTop: R.hole, marginBottom: M.tight },
  back: { position: 'absolute', top: R.calDrop, right: 0, bottom: -R.calDrop, left: 0, borderRadius: R.calRadius, transform: [{ rotate: R.calBack }] },
  sheet: { borderRadius: R.calRadius, overflow: 'hidden' },
  band: { paddingTop: M.gap, paddingBottom: R.calBand, paddingHorizontal: M.gutter },
  words: { paddingHorizontal: M.gutter, paddingTop: M.tight, paddingBottom: M.gap },
  hole: { position: 'absolute', top: R.holeUp, width: R.hole, height: R.holeTall, borderRadius: R.hole },
  left: { left: R.middle, marginLeft: -M.wide * 3 },
  right: { right: R.middle, marginRight: -M.wide * 3 },
  bell: { position: 'absolute', right: R.bellRight, transformOrigin: 'top' },
  low: { bottom: R.bellLow },
  high: { top: R.bellHigh },
});
