import { useEffect } from 'react';
import { View } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useApp, useTheme } from '../app';
import { Icon } from '../parts/Icon';
import { T, Tap } from '../parts/ui';
import { edit as s } from './plan.tokens';

/** One number with a large button either side. The number tips the way it changed. */
export function Stepper({ value, text, unit, down, up, onChange, min, max, by, big = text }: {
  value: number; text: string; unit: string; down: string; up: string; onChange: (n: number) => void; min: number; max: number; by: number; big?: string;
}) {
  const { c } = useTheme();
  const { calm } = useApp();
  const lift = useSharedValue(0), last = useSharedValue(value);
  useEffect(() => {
    if (last.value === value) return;
    const way = value > last.value ? 1 : -1; last.value = value;
    if (!calm) lift.value = withSequence(withTiming(way * 9, { duration: 0 }), withTiming(0, { duration: 220, reduceMotion: ReduceMotion.Never }));
  }, [value, calm, last, lift]);
  const roll = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }));
  const step = (way: number) => onChange(Math.max(min, Math.min(max, value + way * by)));
  return <View style={s.stepper} accessibilityRole="adjustable" accessibilityValue={{ text: text + ' ' + unit }}>
    <Tap label={down} disabled={value <= min} onPress={() => step(-1)} style={[s.step, { backgroundColor: c.sunk }]}><Icon name="minus" color={c.ink} size={26} weight={2.1} /></Tap>
    <View style={s.value}><Reanimated.View style={roll}><T role="figure" center tabular>{big}</T></Reanimated.View><T role="note" tone="soft" center>{unit}</T></View>
    <Tap label={up} disabled={value >= max} onPress={() => step(1)} style={[s.step, { backgroundColor: c.sunk }]}><Icon name="plus" color={c.ink} size={26} weight={2.1} /></Tap>
  </View>;
}
