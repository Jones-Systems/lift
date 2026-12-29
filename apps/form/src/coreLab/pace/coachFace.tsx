import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { p } from './kit';
import { run, useStill } from './motion';
import { c } from './coach.tokens';

function Dot({ index }: { index: number }) {
  const still = useStill();
  const lit = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    lit.value = withDelay(index * c.dot.time / 3, withRepeat(withTiming(1, run(c.dot.time)), -1, true));
    return () => cancelAnimation(lit);
  }, [index, lit, still]);
  const light = useAnimatedStyle(() => ({ opacity: c.dot.rest + (1 - c.dot.rest) * lit.value }));
  return <Animated.View style={[s.dot, light]} />;
}

/** The coach is writing: three small dots that brighten in turn. */
export const Writing = () => <View style={s.dots}>{[0, 1, 2].map(i => <Dot key={i} index={i} />)}</View>;

const s = StyleSheet.create({
  dots: { flexDirection: 'row', alignItems: 'center', gap: p.space.xs, minHeight: p.type.body[1] },
  dot: { width: c.dot.size, height: c.dot.size, borderRadius: c.dot.size, backgroundColor: p.theme.muted },
});
