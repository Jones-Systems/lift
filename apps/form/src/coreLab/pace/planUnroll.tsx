import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { run, useStill } from './motion';

/**
 * Opens details in place, downward from the row they belong to. Closed content is not mounted.
 * `onTall` gives the full height as soon as it is known, so a page can make room.
 */
export function Unroll({ open, children, onTall }: { open: boolean; children: ReactNode; onTall?(height: number): void }) {
  const still = useStill();
  const [here, setHere] = useState(open);
  if (open && !here) setHere(true);
  const out = useSharedValue(0);
  const tall = useSharedValue(0);
  const [measured, setMeasured] = useState(false);
  if (!here && measured) setMeasured(false);
  useEffect(() => {
    if (!here || !measured) return;
    if (open) { out.value = still ? 1 : withTiming(1, run(300)); return; }
    if (still) { out.value = 0; setHere(false); return; }
    out.value = withTiming(0, run(210), done => { if (done) scheduleOnRN(setHere, false); });
  }, [here, measured, open, out, still]);
  useEffect(() => () => cancelAnimation(out), [out]);
  const height = useAnimatedStyle(() => ({ height: tall.value * out.value }));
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
    </Animated.View>
  );
}

const s = StyleSheet.create({
  clip: { overflow: 'hidden' },
  whole: { position: 'absolute', top: 0, left: 0, right: 0 },
});
