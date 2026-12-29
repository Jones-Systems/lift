import React, { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../features/shared/motionProvider';
import Svg, { Path } from 'react-native-svg';
import { chart, p, type Inks } from './progress.tokens';
import { chosenState } from './todayBand';
import { useExtras } from './store';
import { color, s, spring, type } from './tokens';
import { Light } from './Ground';
import { Icon } from './Icon';
import { T, useLayout } from './ui';

/** Like useState, but the choice is still there after a visit to another page or a reload. */
export function useKept<V>(name: string, initial: V) {
  const { views, setView } = useExtras();
  const change = (next: V) => setView(name, next);
  return [name in views ? views[name] as V : initial, change] as const;
}

/** The mark of a new best. A star only ever means a favorite. */
export function BestMarks({ tint = color.ink }: { tint?: string }) {
  return <Icon name="up" size={chart.bestMark + 4} tint={tint} />;
}
/** What the two colours of a chart stand for, each with its amount where that helps. */
export function Legend({ inks, main, snack }: { inks: Inks; main: string; snack: string }) {
  return <View style={p.legend}>
    {([[main, inks.main, undefined], [snack, inks.snack, inks.edge]] as const).map(([label, tint, edge]) => <View key={label} style={p.key}>
      <View style={[p.swatch, { backgroundColor: tint }, edge && [p.edged, { borderColor: edge }]]} />
      <T kind="small" style={{ color: inks.text }}>{label}</T>
    </View>)}
  </View>;
}

/** Filled when it is a favorite, an outline when it is not. */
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

/** The deep panel the main chart stands on, lit like the screens you move on. */
export function Field({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return <View style={[p.field, style]}>
    <View aria-hidden style={p.slab}><Light tone="deep" /></View>
    {children}
  </View>;
}

/** One choice out of a few. The marker stretches toward the new choice, then lets go. */
export function Switch<V extends string>({ options, value, onChange, names, field }: {
  options: readonly V[]; value: V; onChange(value: V): void; names?: Record<V, string>; field?: boolean;
}) {
  const quiet = useReduceMotion();
  const { scale, width: page } = useLayout();
  const [width, setWidth] = useState(0);
  const index = options.indexOf(value);
  const head = useSharedValue(index), tail = useSharedValue(index);
  useEffect(() => {
    head.value = quiet ? index : withSpring(index, spring.press);
    tail.value = quiet ? index : withSpring(index, spring.settle);
  }, [head, index, quiet, tail]);
  const one = (width - 8) / options.length;
  // One row as long as the longest word has room in its place; only then a column.
  const longest = Math.max(...options.map(option => (names?.[option] ?? option).length));
  const room = ((page - 52) / options.length - 14) / longest;
  const large = chart.wordWidth > room;
  const word = scale > 1 && !large ? { fontSize: Math.min(type.label.fontSize * scale, room / chart.wordEm) } : null;
  const moving = useAnimatedStyle(() => ({
    width: one * (1 + Math.abs(head.value - tail.value)), transform: [{ translateX: Math.min(head.value, tail.value) * one }],
  }));
  return <View style={[p.switch, field ? p.switchField : p.switchPage, large && p.switchTall]} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    {!large && width > 0 && <Animated.View pointerEvents="none" style={[p.marker, moving]} />}
    {options.map(option => {
      const on = option === value;
      return <Pressable key={option} accessibilityRole="button" accessibilityLabel={names?.[option] ?? option} {...chosenState(on)}
        onPress={() => onChange(option)} style={({ pressed }) => [p.option, large && p.optionTall, on && (large || !width) && p.optionOn, pressed && s.pressed]}>
        <T kind="label" style={[s.centered, word, on ? s.accent : field ? p.ice : s.muted]}>{names?.[option] ?? option}</T>
      </Pressable>;
    })}
  </View>;
}
