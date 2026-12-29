import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { lift } from '../motion';
import { Button, d, Txt, useGround } from '../ui';

/** Says what just changed, right where it changed, with the way back beside it. It stays until the next change. */
export function WayBack({ text, undo }: { text: string; undo(): void }) {
  const ground = useGround();
  const reduced = useReduceMotion();
  const x = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    x.value = reduced ? 1 : withTiming(1, { duration: 320, easing: lift });
    return () => cancelAnimation(x);
  }, [reduced, x]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: (x.value - 1) * d.gap.xl }] }));
  return (
    <Animated.View accessibilityLiveRegion="polite" testID="dawn-way-back" style={[s.line, { backgroundColor: ground.panelOn }, motion]}>
      <Txt role="small" style={s.words}>{text}</Txt>
      <Button kind="plain" icon="undo-2" label="Undo" onPress={undo} style={s.undo} />
    </Animated.View>
  );
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: d.gap.sm, minHeight: d.touch, paddingLeft: d.gap.lg, paddingRight: d.gap.sm, borderRadius: d.round.sm, marginVertical: d.gap.xs },
  words: { flexGrow: 1, flexBasis: d.touch * 3, paddingVertical: d.gap.xs },
  undo: { flexShrink: 0 },
});
