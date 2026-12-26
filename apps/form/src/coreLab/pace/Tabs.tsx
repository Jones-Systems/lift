import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon, type IconName } from '../../features/shared/icons';
import { p, useLarge } from './kit';
import { settle, Tap, useStill } from './motion';
import { previewText } from './textSize';

export type Tab = 'today' | 'plan' | 'workout' | 'coach' | 'progress';
const tabs: [Tab, IconName, string][] = [
  ['today', 'house', 'Today'], ['plan', 'calendar-days', 'Plan'], ['workout', 'dumbbell', 'Workout'],
  ['coach', 'message-circle', 'Coach'], ['progress', 'chart-no-axes-combined', 'Progress'],
];

/** The tab bar. A short lane slides under the tab in use, along the same track for all five. */
export function Tabs({ current, select }: { current: Tab; select(tab: Tab): void }) {
  const still = useStill();
  const [width, setWidth] = useState(0);
  const large = useLarge();
  const each = Math.max(0, width - p.space.s * 2) / tabs.length;
  // The longest label still fits its own fifth of a narrow bar.
  const size = Math.max(p.type.small[0], Math.min(p.type.small[0] * Math.min(p.tabGrow, previewText), each * p.tabFit));
  const at = tabs.findIndex(([key]) => key === current);
  const x = useSharedValue(at);
  useEffect(() => { x.value = still ? at : withSpring(at, settle); }, [at, still, x]);
  const marker = useAnimatedStyle(() => ({ transform: [{ translateX: p.space.s + x.value * each + (each - 34) / 2 }] }));
  return (
    <View accessibilityRole="tablist" onLayout={event => setWidth(event.nativeEvent.layout.width)} style={s.bar}>
      {width > 0 && <Animated.View pointerEvents="none" style={[s.marker, marker]} />}
      {tabs.map(([key, icon, label]) => {
        const on = key === current;
        return (
          <Tap key={key} role="tab" label={label} state={{ selected: on }} feel="selection" testID={'tab-' + key} onPress={() => select(key)}
            style={s.tab}>
            <Icon name={icon} size={large ? p.size.iconL : p.size.icon} color={on ? p.theme.action : p.theme.muted} />
            <Text maxFontSizeMultiplier={p.tabGrow} numberOfLines={1} style={[s.label, { fontSize: size, lineHeight: size * 1.3 }, on && s.on]}>{label}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: p.theme.card, paddingHorizontal: p.space.s, paddingTop: p.space.s, paddingBottom: p.space.xs, borderTopLeftRadius: p.radius.l, borderTopRightRadius: p.radius.l },
  tab: { flex: 1, minHeight: p.size.button - p.space.xs, alignItems: 'center', justifyContent: 'center', gap: p.space.xxs },
  label: { fontFamily: p.theme.body, color: p.theme.muted, textAlign: 'center', marginHorizontal: -p.space.s },
  on: { fontFamily: p.theme.bold, color: p.theme.action },
  marker: { position: 'absolute', top: 0, left: 0, width: p.size.tabMark, height: p.space.xs, borderRadius: p.radius.s, backgroundColor: p.theme.action },
});
