import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon, type IconName } from '../../features/shared/icons';
import { p, Txt, useTextScale } from './kit';
import { settle, Tap, useStill } from './motion';

export type Tab = 'today' | 'plan' | 'workout' | 'coach' | 'progress';
const tabs: [Tab, IconName, string][] = [
  ['today', 'house', 'Today'], ['plan', 'calendar-days', 'Plan'], ['workout', 'dumbbell', 'Workout'],
  ['coach', 'message-circle', 'Coach'], ['progress', 'chart-no-axes-combined', 'Progress'],
];

/** The tab bar. A short lane slides under the tab in use, along the same track for all five. */
export function Tabs({ current, select }: { current: Tab; select(tab: Tab): void }) {
  const still = useStill();
  const [width, setWidth] = useState(0);
  const wrap = useTextScale() > 1.33;
  const each = Math.max(0, width - p.space.s * 2) / tabs.length;
  const at = tabs.findIndex(([key]) => key === current);
  const x = useSharedValue(at);
  useEffect(() => { x.value = still ? at : withSpring(at, settle); }, [at, still, x]);
  const marker = useAnimatedStyle(() => ({ transform: [{ translateX: p.space.s + x.value * each + (each - 34) / 2 }] }));
  return (
    <View accessibilityRole="tablist" onLayout={event => setWidth(event.nativeEvent.layout.width)} style={[s.bar, wrap && s.wrap]}>
      {!wrap && width > 0 && <Animated.View pointerEvents="none" style={[s.marker, marker]} />}
      {tabs.map(([key, icon, label]) => {
        const on = key === current;
        return (
          <Tap key={key} role="tab" label={label} state={{ selected: on }} feel="selection" testID={'tab-' + key} onPress={() => select(key)}
            style={[s.tab, wrap && s.wideTab]}>
            <Icon name={icon} size={p.size.icon} color={on ? p.theme.action : p.theme.muted} />
            <Txt role="small" color={on ? p.theme.action : p.theme.muted} style={on && s.on} center>{label}</Txt>
          </Tap>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: p.theme.card, paddingHorizontal: p.space.s, paddingTop: p.space.s, paddingBottom: p.space.xs, borderTopLeftRadius: p.radius.l, borderTopRightRadius: p.radius.l },
  wrap: { flexWrap: 'wrap' },
  tab: { flex: 1, minHeight: p.size.button - p.space.xs, alignItems: 'center', justifyContent: 'center', gap: p.space.xxs },
  wideTab: { flexGrow: 1, flexShrink: 0, flexBasis: '30%' },
  on: { fontFamily: p.theme.bold },
  marker: { position: 'absolute', top: 0, left: 0, width: p.size.tabMark, height: p.space.xs, borderRadius: p.radius.s, backgroundColor: p.theme.action },
});
