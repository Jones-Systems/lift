// Time, not a scale. Each mark sits at today; an open ring waits on the day the person chose to compare. Choosing
// another day moves every ring, one just after the other, and choosing no day lets the line fade out ahead.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { settle } from './settings';
import { Txt, useEnv } from './ui';
import { dim } from './tokens';

const DOT = 14, RING = 18, LONGEST = 12;
const spring = { ...settle, stiffness: 64, damping: 13 };
/** Where a day sits along the line. The longest choice reaches the far end. */
export const along = (weeks: number) => (weeks ? weeks / LONGEST : 1);

export function Ahead({ weeks, delay = 0, from, to }: { weeks: number; delay?: number; from?: string; to?: string }) {
  const { tone, calm } = useEnv(), [w, setW] = useState(0), at = useSharedValue(calm ? along(weeks) : 0), there = useSharedValue(weeks ? 1 : 0);
  useEffect(() => {
    if (calm) { at.value = along(weeks); there.value = weeks ? 1 : 0; return undefined; }
    const id = setTimeout(() => { at.value = withSpring(along(weeks), spring); there.value = withSpring(weeks ? 1 : 0, { ...spring, damping: 18 }); }, delay);
    return () => clearTimeout(id);
  }, [weeks, calm, delay, at, there]);
  const room = Math.max(0, w - RING);
  const line = useAnimatedStyle(() => ({ width: Math.max(0, at.value * room), opacity: 0.35 + 0.65 * Math.min(1, Math.max(0, there.value)) }));
  const ring = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, there.value)), transform: [{ translateX: Math.max(0, at.value * room) }, { scale: 0.6 + 0.4 * there.value }] }));
  const word = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, there.value)), transform: [{ translateX: Math.max(0, Math.min(at.value * room + RING - 150, w - 150)) }] }));
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={s.row}>
        <Reanimated.View style={[s.line, { backgroundColor: tone.mark }, line]} />
        <View style={[s.dot, { backgroundColor: tone.mark }]} />
        <Reanimated.View style={[s.ring, { borderColor: tone.mark, backgroundColor: tone.room }, ring]} />
      </View>
      {from ? <View style={s.words}><Txt role="small" soft>{from}</Txt>{to ? <Reanimated.View style={[s.to, word]}><Txt role="smallStrong" align="right">{to}</Txt></Reanimated.View> : null}</View> : null}
    </View>
  );
}
const s = StyleSheet.create({
  row: { height: dim.ahead.row.height, justifyContent: 'center' }, line: { position: 'absolute', left: DOT / 2, height: dim.ahead.line.height, borderRadius: dim.ahead.line.borderRadius }, dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  ring: { position: 'absolute', left: 0, width: RING, height: RING, borderRadius: RING / 2, borderWidth: dim.ahead.ring.borderWidth }, words: { minHeight: dim.ahead.words.minHeight }, to: { position: 'absolute', left: 0, width: dim.ahead.to.width },
});
