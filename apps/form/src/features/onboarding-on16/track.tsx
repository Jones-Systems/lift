// A line with a few named places on it. Tap a place, or slide the mark along; it settles on the nearest one.
import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { gap, needle } from './settings';
import { Txt, useEnv } from './ui';
import { dim } from './tokens';

/** `value` -1 means that nothing has been chosen yet: the line then shows its places and no mark. */
export function Track({ labels, value, onChange, testID, label }: { labels: readonly string[]; value: number; onChange: (n: number) => void; testID: string; label: string }) {
  const { tone, calm, big } = useEnv(), [width, setWidth] = useState(0), step = width / labels.length, x = useSharedValue(0), held = useRef(false), from = useRef(0), live = useRef({ step, value, onChange, count: labels.length });
  live.current = { step, value, onChange, count: labels.length };
  const none = value < 0;
  useEffect(() => { if (!width || held.current || none) return; const to = (value + 0.5) * step; x.value = calm || x.value === 0 ? to : withSpring(to, needle); }, [value, none, step, width, calm, x]);
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false, onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4 && Math.abs(g.dx) > Math.abs(g.dy), onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { held.current = true; from.current = (Math.max(0, live.current.value) + 0.5) * live.current.step; },
    onPanResponderMove: (_, g) => { const l = live.current, at = Math.min((l.count - 0.5) * l.step, Math.max(l.step / 2, from.current + g.dx)); x.value = at; const n = Math.round(at / l.step - 0.5); if (n !== l.value) l.onChange(n); },
    onPanResponderRelease: () => { held.current = false; const l = live.current; x.value = withSpring((l.value + 0.5) * l.step, needle); }, onPanResponderTerminate: () => { held.current = false; },
  }), [x]);
  const mark = useAnimatedStyle(() => ({ opacity: none ? 0 : 1, transform: [{ translateX: x.value - 15 }] })), run = useAnimatedStyle(() => ({ width: none ? 0 : Math.max(0, x.value - step / 2) }));
  return (
    <View {...pan.panHandlers} accessibilityRole="radiogroup" accessibilityLabel={label} testID={testID} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[s.track, Platform.OS === 'web' && ({ touchAction: 'pan-y', userSelect: 'none', cursor: 'grab' } as unknown as ViewStyle)]}>
      <View style={[s.base, { left: step / 2, right: step / 2, backgroundColor: tone.line }]} /><Reanimated.View style={[s.run, { left: step / 2, backgroundColor: tone.mark }, run]} />
      <Reanimated.View pointerEvents="none" style={[s.mark, { backgroundColor: tone.mark }, mark]}><View style={[s.pip, { backgroundColor: tone.room }]} /></Reanimated.View>
      <View style={s.places}>{labels.map((name, i) => (
        <Pressable key={name} testID={`${testID}-${i}`} accessibilityRole="radio" aria-checked={i === value} accessibilityLabel={name} onPress={() => onChange(i)} style={s.place}>
          {big || none ? <View style={[s.dot, { backgroundColor: i === value ? 'transparent' : tone.mark }]} /> : null}{big ? null : <Txt role={i === value ? 'smallStrong' : 'small'} soft={i !== value} align="center">{name}</Txt>}
        </Pressable>
      ))}</View>
      {/* The largest letters need the full width, so the chosen place is written once, under the line. */}
      {big && !none ? <Txt role="smallStrong">{labels[value]}</Txt> : null}
    </View>
  );
}
const s = StyleSheet.create({
  track: { minHeight: dim.track.track.minHeight }, base: { position: 'absolute', top: dim.track.base.top, height: dim.track.base.height, borderRadius: dim.track.base.borderRadius }, run: { position: 'absolute', top: dim.track.run.top, height: dim.track.run.height, borderRadius: dim.track.run.borderRadius },
  mark: { position: 'absolute', top: dim.track.mark.top, width: dim.track.mark.width, height: dim.track.mark.height, borderRadius: dim.track.mark.borderRadius, alignItems: 'center', justifyContent: 'center' }, pip: { width: dim.track.pip.width, height: dim.track.pip.height, borderRadius: dim.track.pip.borderRadius },
  dot: { position: 'absolute', alignSelf: 'center', top: dim.track.dot.top, width: dim.track.dot.width, height: dim.track.dot.height, borderRadius: dim.track.dot.borderRadius },
  places: { flexDirection: 'row' }, place: { flex: 1, paddingTop: dim.track.place.paddingTop, paddingHorizontal: gap.s4 / 2, minHeight: dim.track.place.minHeight },
});
