import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon, type IconName } from '../../features/shared/icons';
import { haptic, motionDistance, springConfig } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Theme } from '../contract';
import { Type } from '../kit';

/** The button on one side of a number. */
export type Side = { icon: IconName; label: string; disabled: boolean; press(): void; button?: { current: View | null } };

function Step({ theme, side: { icon, label, disabled, press, button }, hold }: { theme: Theme; side: Side; hold: boolean }) {
  // Holding the button keeps going. The latest step is read each time, so it stops at the end of the range.
  const step = useRef(press);
  step.current = disabled ? () => undefined : press;
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const stop = () => clearInterval(timer.current);
  useEffect(() => stop, []);
  return (
    <Pressable ref={button} accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
      accessibilityState={{ disabled }} onPress={() => { haptic('selection'); press(); }} onPressOut={stop}
      onLongPress={hold ? () => { stop(); timer.current = setInterval(() => step.current(), 110); } : undefined}
      style={({ pressed }) => [s.step, pressed && { backgroundColor: theme.line }]}>
      <Icon name={icon} size={21} color={disabled ? theme.line : theme.action} />
    </Pressable>
  );
}

/** One number with a button on each side. The number hops up or down as it changes and can always be read. */
export function Stepper({ theme, value, shown = String(value), unit, less, more, hold = false, wide }: {
  theme: Theme; value: number; /** The number as written, when that is not `value`. */ shown?: string;
  /** What is counted, under the number. */ unit: string; less: Side; more: Side; /** Holding a button repeats it. */ hold?: boolean;
  /** Takes a line of its own. */ wide: boolean;
}) {
  const calm = useReduceMotion();
  const last = useRef(value);
  const hop = useSharedValue(0);
  useEffect(() => {
    const up = value > last.current;
    if (value === last.current) return;
    last.current = value;
    if (calm) return;
    hop.value = up ? motionDistance.valueTick : -motionDistance.valueTick;
    hop.value = withSpring(0, springConfig('snappy', calm));
  }, [calm, hop, value]);
  const hopping = useAnimatedStyle(() => ({ transform: [{ translateY: hop.value }] }));
  return (
    <View style={[s.stepper, !wide && s.half, { backgroundColor: theme.card, borderColor: theme.line, borderRadius: theme.radius }]}>
      <Step theme={theme} side={less} hold={hold} />
      <View style={s.value} accessible accessibilityLabel={`${shown} ${unit}`} accessibilityLiveRegion="polite">
        <Animated.View style={hopping}>
          <Type theme={theme} role="strong" style={[s.number, shown.length > 4 && s.long]}>{shown}</Type>
        </Animated.View>
        <Type theme={theme} role="caption" color={theme.muted} style={s.unit}>{unit}</Type>
      </View>
      <Step theme={theme} side={more} hold={hold} />
    </View>
  );
}

const s = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: v3.stroke.line, minHeight: v3.size.pt48 },
  half: { flex: 1 },
  step: { width: v3.size.touchMinimum, minHeight: v3.size.touchMinimum, alignItems: 'center', justifyContent: 'center', borderRadius: v3.radius.r24 },
  value: { flex: 1, paddingVertical: v3.space.s2 },
  number: { textAlign: 'center', fontVariant: ['tabular-nums'] },
  long: { fontSize: v3.typeSize.pt15 },
  unit: { textAlign: 'center', marginTop: -v3.space.s4 },
});
