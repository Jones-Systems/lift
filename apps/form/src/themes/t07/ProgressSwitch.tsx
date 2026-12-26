// A choice between a few words: a blob slides and stretches to the chosen one, the way the navigation's does.
import { useEffect, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useThemeText } from '../core/useFormApp';
import { springOf, Squash, Txt, useCalm } from './kit';
import { c, fade, radius, sp } from './tokens';

export function Switch<Key extends string>({ options, value, onChange, ink, ground, style, label }: {
  options: readonly { key: Key; name: string; label?: string }[]; value: Key; onChange: (key: Key) => void; ink: string; ground: string; style?: StyleProp<ViewStyle>; label: string;
}) {
  const calm = useCalm();
  const { large } = useThemeText();
  const [width, setWidth] = useState(0);
  const cell = (width - sp[8]) / options.length;
  const index = options.findIndex((option) => option.key === value);
  const left = useSharedValue(index);
  const right = useSharedValue(index + 1);
  useEffect(() => {
    if (calm) { left.value = index; right.value = index + 1; return; }
    const forward = index > left.value;
    left.value = withSpring(index, springOf(forward ? 'heavy' : 'swing'));
    right.value = withSpring(index + 1, springOf(forward ? 'swing' : 'heavy'));
  }, [index, calm, left, right]);
  // Whatever the spring does, the blob stays inside its rail.
  const slide = useAnimatedStyle(() => {
    const from = Math.max(0, left.value);
    return { left: sp[4] + from * cell, width: Math.max(sp[40], (Math.min(options.length, right.value) - from) * cell) };
  });
  return (
    <View accessibilityRole="tablist" accessibilityLabel={label} style={[s.track, large && s.wrap, style]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {/* Shades toward the ink side, so words keep their contrast on every field. */}
      <View style={[s.rail, { backgroundColor: ground === c.ink ? c.white : c.ink }]} />
      {width && !large ? <Reanimated.View style={[s.blob, { backgroundColor: ink }, slide]} /> : null}
      {options.map((option) => {
        const on = option.key === value;
        return (
          <Squash key={option.key} role="tab" give={0.08} label={option.label ?? option.name} state={{ selected: on }} onPress={() => onChange(option.key)}
            style={[s.option, large ? s.free : s.even, on && (large || !width) && { backgroundColor: ink }]}>
            <Txt role="strong" align="center" color={on ? ground : ink}>{option.name}</Txt>
          </Squash>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  track: { flexDirection: 'row', alignItems: 'center', padding: sp[4], minHeight: sp[56] },
  wrap: { flexWrap: 'wrap', alignSelf: 'flex-start' },
  rail: { ...StyleSheet.absoluteFill, borderRadius: radius.card, opacity: fade.faint },
  blob: { position: 'absolute', top: sp[4], bottom: sp[4], borderRadius: radius.pill },
  option: { minHeight: sp[48], borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  even: { flex: 1 },
  free: { paddingHorizontal: sp[18] },
});
