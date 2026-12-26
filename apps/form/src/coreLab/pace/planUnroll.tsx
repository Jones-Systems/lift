import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { p } from './kit';
import { run, useStill } from './motion';
import { g } from './plan.tokens';

/** Quick off the line, then one small settle. */
const unroll = { stiffness: 190, damping: 21, mass: 0.9, reduceMotion: ReduceMotion.Never } as const;

/**
 * Opens a lane in place, like a mat being rolled out: the roll at its front edge gets thinner as it goes.
 * Closed content is not mounted. `onTall` gives the full height as soon as it is known, so a page can make room.
 */
export function Unroll({ open, roll, children, onTall }: { open: boolean; roll: string; children: ReactNode; onTall?(height: number): void }) {
  const still = useStill();
  const [here, setHere] = useState(open);
  if (open && !here) setHere(true);
  const out = useSharedValue(0);
  const tall = useSharedValue(0);
  const [measured, setMeasured] = useState(false);
  if (!here && measured) setMeasured(false);
  useEffect(() => {
    if (!here || !measured) return;
    if (open) { out.value = still ? 1 : withSpring(1, unroll); return; }
    if (still) { out.value = 0; setHere(false); return; }
    out.value = withTiming(0, run(210), done => { if (done) scheduleOnRN(setHere, false); });
  }, [here, measured, open, out, still]);
  useEffect(() => () => cancelAnimation(out), [out]);
  const height = useAnimatedStyle(() => ({ height: tall.value * out.value }));
  const edge = useAnimatedStyle(() => {
    const left = Math.max(0, 1 - out.value);
    return { height: g.roll.thick * Math.min(1, left * 2.4), opacity: out.value > 0.02 && left > 0.01 ? 1 : 0 };
  });
  if (!here) return null;
  return (
    <Animated.View style={[s.clip, height]}>
      <View style={s.whole} onLayout={({ nativeEvent: { layout } }) => {
        if (!layout.height) return;
        tall.value = measured && !still ? withTiming(layout.height, run(180)) : layout.height;
        onTall?.(layout.height);
        if (!measured) setMeasured(true);
      }}>
        {children}
      </View>
      <Animated.View pointerEvents="none" style={[s.roll, { backgroundColor: roll }, edge]} />
    </Animated.View>
  );
}

const s = StyleSheet.create({
  // Reaches past the lane's end margin, so the roll runs off the page with the lane.
  clip: { overflow: 'hidden', marginRight: -g.lane.tail },
  whole: { position: 'absolute', top: 0, left: 0, right: 0, paddingRight: g.lane.tail },
  roll: { position: 'absolute', bottom: 0, left: 0, right: 0, borderTopLeftRadius: p.radius.m, borderBottomLeftRadius: p.radius.m },
});
