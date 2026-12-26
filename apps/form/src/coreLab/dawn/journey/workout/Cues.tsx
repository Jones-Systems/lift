import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import type { Move } from '../../../contract';
import { lift } from '../motion';
import { theme, Txt, useGutter } from '../ui';
import { d, light, w } from './tokens';

/** The short steps of a movement, with the person's own main cue first. */
export function stepsOf(move: Move, main?: string) {
  const cues = move.cues?.length ? move.cues : [move.cue];
  return main && cues.includes(main) ? [main, ...cues.filter(cue => cue !== main)] : [...cues];
}

/** A numbered sun for one step. The step the figure is showing swells once and lights up. */
export function StepSun({ number, on, size = w.stage.cue }: { number: number; on: boolean; size?: number }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(0);
  const before = useRef(on);
  useEffect(() => {
    const lit = on && !before.current;
    before.current = on;
    if (!lit || reduced) return;
    up.value = withSequence(withTiming(1, { duration: 200, easing: lift }), withTiming(0, { duration: 420, easing: lift }));
    return () => { cancelAnimation(up); up.value = 0; };
  }, [on, reduced, up]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.12 * up.value }] }));
  return (
    <Animated.View style={[{ width: size, height: size }, motion]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 30 30">
        <Path d="M15 1C23.4 .8 29.2 7 29 15C28.9 23.2 22.8 29.1 14.8 29C6.6 28.8 .9 22.9 1 14.9C1.1 6.8 7 1.2 15 1Z" fill={on ? light.sun : light.unlit}
          stroke={on ? light.goldDeep : light.unlitEdge} strokeWidth={1.4} />
        <SvgText x={15} y={20.6} textAnchor="middle" fontFamily={theme.bold} fontSize={16} fill={on ? theme.ink : theme.muted}>{number}</SvgText>
      </Svg>
    </Animated.View>
  );
}

/**
 * How to do it, one short step at a time, sideways. It turns to the next step with each repetition the
 * figure shows, until a finger takes over.
 */
export function Cues({ steps, at }: { steps: readonly string[]; at: number }) {
  const reduced = useReduceMotion();
  const gutter = useGutter();
  const { width: page } = useWindowDimensions();
  const [width, setWidth] = useState(page);
  const [held, hold] = useState<number>();
  const list = useRef<ScrollView>(null);
  // The next step always shows its edge, so it is clear there is more.
  const card = steps.length > 1 ? width - gutter * 2 - d.gap.xxl : width - gutter * 2;
  const pitch = card + d.gap.md;
  const shown = held ?? at;
  useEffect(() => { if (held === undefined) list.current?.scrollTo({ x: at * pitch, animated: !reduced }); }, [at, held, pitch, reduced]);
  const byHand = () => { if (held === undefined) hold(at); };
  return (
    <View onLayout={({ nativeEvent }) => { if (nativeEvent.layout.width) setWidth(nativeEvent.layout.width); }}
      accessibilityLabel="How to do it" role="group">
      <ScrollView ref={list} horizontal showsHorizontalScrollIndicator={false} snapToInterval={pitch} decelerationRate="fast"
        scrollEventThrottle={32} contentContainerStyle={{ paddingHorizontal: gutter, gap: d.gap.md }}
        onTouchStart={byHand} onScrollBeginDrag={byHand}
        onScroll={({ nativeEvent }) => { if (held !== undefined) hold(Math.min(steps.length - 1, Math.max(0, Math.round(nativeEvent.contentOffset.x / pitch)))); }}>
        {steps.map((cue, i) => (
          <View key={cue} style={[s.step, { width: card }]}>
            <StepSun number={i + 1} on={i === shown} />
            <Txt tone={i === shown ? 'ink' : 'muted'} style={s.words}>{cue}</Txt>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  step: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm, minHeight: d.touch - d.gap.xs },
  words: { flex: 1 },
});
