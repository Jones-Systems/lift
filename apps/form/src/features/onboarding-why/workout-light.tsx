// The light of a rest: it rises over the whole screen on a slow breath in and sinks on the way out. No shape in it.
import { useEffect, useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { TIME, W } from './plan-tokens';
import { motion as M } from './tokens';
import { useUi } from './ui';

/** Whether this is the breath in. Stops while the workout is paused. */
export function useBreath(on: boolean): boolean {
  const [inward, setIn] = useState(true), [was, setWas] = useState(on);
  if (was !== on) { setWas(on); if (on) setIn(true); }
  useEffect(() => { if (!on) return undefined; const id = setTimeout(() => setIn((x) => !x), inward ? TIME.breathIn : TIME.breathOut); return () => clearTimeout(id); }, [on, inward]);
  return inward;
}
export function BreathingLight({ on, inward, full }: { on: boolean; inward: boolean; /** Rest is over: the light stays up. */ full: boolean }) {
  const { c, calm } = useUi(), id = `why-breath-${useId().replace(/\W/g, '')}`, at = useSharedValue(0), show = useSharedValue(0);
  useEffect(() => { show.value = withTiming(on ? 1 : 0, { duration: calm ? M.reduced : M.travel }); }, [on, calm, show]);
  useEffect(() => {
    if (!on) { at.value = withTiming(0, { duration: calm ? M.reduced : M.travel }); return; }
    if (calm) { at.value = W.tideRest; return; }
    at.value = withTiming(full || inward ? 1 : 0, { duration: full ? M.travel : inward ? TIME.breathIn : TIME.breathOut, easing: Easing.inOut(Easing.sin) });
  }, [on, inward, full, calm, at]);
  const rise = useAnimatedStyle(() => ({ opacity: show.value * (0.35 + at.value * 0.65), transform: [{ translateY: `${(1 - at.value) * W.tide * 100}%` as never }] }));
  return (
    <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, s.clip]}>
      <Reanimated.View style={[StyleSheet.absoluteFill, rise]}>
        <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
          <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.light} stopOpacity="0" /><Stop offset="0.45" stopColor={c.light} stopOpacity="0.1" /><Stop offset="1" stopColor={c.light} stopOpacity="0.34" /></LinearGradient></Defs>
          <Rect width="100" height="100" fill={`url(#${id})`} />
        </Svg>
      </Reanimated.View>
    </View>
  );
}
const s = StyleSheet.create({ clip: { overflow: 'hidden' } });
