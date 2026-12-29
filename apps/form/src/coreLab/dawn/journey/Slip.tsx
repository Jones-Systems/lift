import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { haptic } from '../../../features/shared/motion';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { hop } from './motion';
import { leaf } from './tokens';
import { Button, d, IconButton, On, Txt, useGround, useGutter } from './ui';

type SlipProps = { text: string; detail?: string; undo(): void; close(): void };
/** Says what just changed, with the way back beside it. It waits for the person and never covers anything. */
export function Slip(props: SlipProps) {
  return <On ground="leaf"><Line {...props} /></On>;
}

function Line({ text, detail, undo, close }: SlipProps) {
  const ground = useGround();
  const gutter = useGutter();
  const reduced = useReduceMotion();
  const up = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    up.value = reduced ? 1 : withSpring(1, hop);
    return () => cancelAnimation(up);
  }, [reduced, up]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * d.gap.xxl }] }));
  return (
    <View style={s.shelf}><Animated.View accessibilityLiveRegion="polite" testID="dawn-slip" style={[s.slip, { marginHorizontal: gutter, backgroundColor: ground.panelOn }, motion]}>
      <View style={s.words}>
        <Txt>{text}</Txt>
        {!!detail && <Txt role="small" tone="muted">{detail}</Txt>}
      </View>
      <Button icon="undo-2" label="Undo" onPress={() => { haptic('light'); undo(); }} style={s.undo} />
      <IconButton label="Dismiss" icon="x" fillColor={ground.panelOn} onPress={close} />
    </Animated.View></View>
  );
}

const s = StyleSheet.create({
  /** The same light surface as the tab bar below, so the line reads as part of it. */
  shelf: { backgroundColor: leaf.back, overflow: 'hidden' },
  words: { flex: 1, minWidth: d.touch * 2 },
  undo: { minHeight: d.touch, paddingHorizontal: d.gap.lg },
  slip: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: d.gap.xs, padding: d.gap.sm, paddingLeft: d.gap.lg, marginVertical: d.gap.sm, borderRadius: d.round.lg },
});
