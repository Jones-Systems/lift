import React, { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import Svg, { Path } from 'react-native-svg';
import { p } from './progress.tokens';
import { color, s, spring } from './tokens';
import { T, useLayout } from './ui';

const kept = new Map<string, unknown>();
/** Like useState, but the choice is still there after a visit to another page. */
export function useKept<V>(name: string, initial: V) {
  const [value, setValue] = useState<V>(() => kept.has(name) ? kept.get(name) as V : initial);
  const change = useCallback((next: V) => { kept.set(name, next); setValue(next); }, [name]);
  return [value, change] as const;
}

/** Filled when it is a favourite, an outline when it is not. */
export function Star({ on, size = 24, tint = color.action }: { on: boolean; size?: number; tint?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill={on ? tint : 'none'} stroke={on ? tint : color.muted} strokeWidth={2} strokeLinejoin="round" accessible={false}>
    <Path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.2-5.6-3.1-5.6 3.1 1.2-6.2L3 9.6l6.3-.8Z" />
  </Svg>;
}
export function Grip() {
  return <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color.action} strokeWidth={2.4} strokeLinecap="round" accessible={false}>
    <Path d="M5 8h14M5 12h14M5 16h14" />
  </Svg>;
}

/** A band of colour with slanted edges that runs from one side of the screen to the other. */
export function Field({ tint, style, children }: { tint: 'deep' | 'sun'; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return <View style={[p.field, style]}>
    <View aria-hidden style={[p.slab, tint === 'deep' ? p.slabDeep : p.slabSun]} />
    {children}
  </View>;
}

/** One choice out of a few. The marker stretches toward the new choice, then lets go. */
export function Switch<V extends string>({ options, value, onChange, names, field }: {
  options: readonly V[]; value: V; onChange(value: V): void; names?: Record<V, string>; field?: boolean;
}) {
  const quiet = useReduceMotion();
  const { large } = useLayout();
  const [width, setWidth] = useState(0);
  const index = options.indexOf(value);
  const head = useSharedValue(index), tail = useSharedValue(index);
  useEffect(() => {
    head.value = quiet ? index : withSpring(index, spring.press);
    tail.value = quiet ? index : withSpring(index, spring.settle);
  }, [head, index, quiet, tail]);
  const one = (width - 8) / options.length;
  const moving = useAnimatedStyle(() => ({
    width: one * (1 + Math.abs(head.value - tail.value)), transform: [{ translateX: Math.min(head.value, tail.value) * one }],
  }));
  return <View style={[p.switch, field ? p.switchField : p.switchPage, large && p.switchTall]} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    {!large && width > 0 && <Animated.View pointerEvents="none" style={[p.marker, moving]} />}
    {options.map(option => {
      const on = option === value;
      return <Pressable key={option} accessibilityRole="button" accessibilityLabel={names?.[option] ?? option} accessibilityState={{ selected: on }}
        onPress={() => onChange(option)} style={({ pressed }) => [p.option, large && p.optionTall, on && (large || !width) && p.optionOn, pressed && s.pressed]}>
        <T kind="label" style={[s.centered, on ? s.accent : field ? p.ice : s.muted]}>{names?.[option] ?? option}</T>
      </Pressable>;
    })}
  </View>;
}
