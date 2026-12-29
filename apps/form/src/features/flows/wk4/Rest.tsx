// Rest is a change of light: the page turns blue-grey and clears from the top as the time runs out. It never holds up the
// next set.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { Defs, LinearGradient, Rect, Stop, Svg } from 'react-native-svg';
import type { Rest } from './model';
import { c, k, motion, s, tabular } from './tokens';
import { T } from './ui';

const TICK_MS = 250;
export const clock = (ms: number): string => { const sec = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };

/** Its upper edge is soft, so it never reads as a panel behind the words. */
export function RestLight({ rest, height, reduceMotion }: { rest: Rest | null; height: number; reduceMotion: boolean }) {
  const level = useRef(new Animated.Value(0)).current, ends = rest && !rest.over ? rest.ends : null, total = rest?.total ?? 1;
  useEffect(() => {
    const left = ends === null ? 0 : Math.max(0, ends - Date.now());
    // With less motion the light is simply on until the rest is over.
    if (reduceMotion) { level.setValue(left ? 1 : 0); return undefined; }
    const out = Easing.bezier(...motion.out), to = Math.max(0, left - motion.fill) / total;
    const run = Animated.sequence([
      Animated.timing(level, { toValue: to, duration: motion.fill, easing: out, useNativeDriver: false }),
      Animated.timing(level, { toValue: 0, duration: Math.max(0, left - motion.fill), easing: Easing.linear, useNativeDriver: false }),
    ]);
    run.start(); return () => run.stop();
  }, [ends, total, reduceMotion, level]);
  return (
    <Animated.View pointerEvents="none" testID="wk4-rest-light" style={[s.light, { transform: [{ translateY: level.interpolate({ inputRange: [0, 1], outputRange: [height + k.restEdge, 0] }) }] }]}>
      <View style={s.lightEdge}><Svg width="100%" height="100%" preserveAspectRatio="none"><Defs><LinearGradient id="wk4-light" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.quiet} stopOpacity={0} /><Stop offset="1" stopColor={c.quiet} stopOpacity={1} /></LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#wk4-light)" /></Svg></View>
      <View style={s.lightFull} />
    </Animated.View>
  );
}

/** Counts by itself, so nothing else on the page is drawn again each second. */
export function RestClock({ rest, as, lead = '' }: { rest: Rest; as: 'clock' | 'clockTall' | 'labelStrong'; lead?: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), TICK_MS); return () => clearInterval(id); }, [rest.ends]);
  const left = clock(rest.ends - now);
  return <T as={as} style={tabular} accessibilityRole="timer" accessibilityLabel={`Rest, ${left} left`} testID="wk4-rest-clock">{`${lead}${left}`}</T>;
}
