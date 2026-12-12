import { tokens as v3 } from '../features/shared/editions.tokens';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Icon, type IconName } from '../features/shared/icons';
import { webChoice } from '../features/shared/webChoice';
import { useStudioFontScale } from './typeScale';
import { haptic } from '../features/shared/motion';
import type { Theme } from './contract';

export type Tab = 'today' | 'plan' | 'workout' | 'coach' | 'progress';
const nav: [Tab, IconName, string][] = [
  ['today', 'house', 'Today'], ['plan', 'calendar-days', 'Plan'], ['workout', 'dumbbell', 'Workout'],
  ['coach', 'message-circle', 'Coach'], ['progress', 'chart-no-axes-combined', 'Progress'],
];

export function Tabs({ theme, current, select }: { theme: Theme; current: Tab; select(tab: Tab): void }) {
  const dimensions = useWindowDimensions();
  const scale = useStudioFontScale();
  const wrap = scale > 1.33;
  return (
    <View accessibilityRole="tablist" style={[s.tabs, {
      backgroundColor: theme.card, borderTopColor: theme.line, flexWrap: wrap ? 'wrap' : 'nowrap',
    }]}>
      {nav.map(([key, icon, label]) => {
        const active = current === key;
        const color = active ? theme.action : theme.muted;
        return (
          <Pressable key={key} accessibilityRole="tab" accessibilityLabel={label} testID={'tab-' + key}
            accessibilityState={{ selected: active }} {...webChoice('tab', { selected: active })}
            onPress={() => { haptic('selection'); select(key); }}
            style={({ pressed }) => [s.tab, { opacity: pressed ? 0.7 : 1, flexBasis: wrap ? Math.ceil(scale * 62) : 0 }]}>
            <View style={[s.pill, { borderRadius: theme.radius, backgroundColor: active ? theme.soft : 'transparent' }]}>
              <Icon name={icon} size={22} color={color} />
            </View>
            <Text style={[s.label, { fontFamily: active ? theme.bold : theme.body, color,
              fontSize: dimensions.width < 355 ? 13 : 14 }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  tabs: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: v3.space.s4, paddingVertical: v3.space.s5 },
  tab: { flexGrow: 1, alignItems: 'center', minWidth: v3.size.touchMinimum, minHeight: v3.size.pt54, justifyContent: 'center', gap: v3.space.s2 },
  pill: { minWidth: v3.size.pt46, paddingVertical: v3.space.s3, alignItems: 'center', justifyContent: 'center' },
  label: { textAlign: 'center' },
});
