// The app's tab bar as this design draws it. The coach is no longer a tab: it is one tap away on every page, so
// the four pages share the width. In the alternative placement the coach stands in the gap in the middle.
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../../shared/icons';
import { fadeTiming, haptic, springConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { OverFill, T, useFlowEnv } from '../kit';
import type { PageId } from './model';
import { t, voice } from './tokens';

const TABS: readonly { id: PageId; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'sun' },
  { id: 'plan', label: 'Plan', icon: 'calendar' },
  { id: 'workout', label: 'Workout', icon: 'dumbbell' },
  { id: 'progress', label: 'Progress', icon: 'trending-up' },
];

export function AppBar({ page, onGo, gap }: { page: PageId; onGo: (page: PageId) => void; gap: boolean }) {
  const { compact } = useFlowEnv();
  return (
    <View accessibilityRole="tablist" style={[s.bar, compact && gap ? s.barTight : null]} testID="voice-tabs">
      {TABS.map((tab, index) => (
        <View key={tab.id} style={[s.cell, gap && index === 2 ? (compact ? s.afterGapCompact : s.afterGap) : null]}>
          <Tab tab={tab} on={tab.id === page} onPress={() => { haptic('selection'); onGo(tab.id); }} />
        </View>
      ))}
    </View>
  );
}

function Tab({ tab, on, onPress }: { tab: (typeof TABS)[number]; on: boolean; onPress: () => void }) {
  const reduce = useReduceMotion();
  const { compact } = useFlowEnv();
  const lit = useSharedValue(on ? 1 : 0);
  useEffect(() => { lit.value = reduce ? withTiming(on ? 1 : 0, fadeTiming(true)) : withSpring(on ? 1 : 0, springConfig('lively', false)); }, [on, reduce, lit]);
  const pill = useAnimatedStyle(() => ({ opacity: Math.min(1, lit.value * 1.4), transform: [{ scaleX: 0.5 + lit.value * 0.5 }] }));
  return (
    <Pressable testID={`voice-tab-${tab.id}`} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected: on }} onPress={onPress} style={s.tab}>
      <View style={s.icon}>
        <Animated.View style={[s.pill, pill]} />
        <OverFill><Icon name={tab.icon} size={voice.bar.icon} color={on ? t.color.action : t.color.secondary} /></OverFill>
      </View>
      <T role="caption" fixed numberOfLines={1} tone={on ? 'action' : 'secondary'} style={compact ? s.labelCompact : null}>{tab.label}</T>
    </Pressable>
  );
}

const s = StyleSheet.create({
  bar: { height: voice.bar.height, flexDirection: 'row', alignItems: 'stretch', paddingHorizontal: t.space.s8 },
  barTight: { paddingHorizontal: t.space.s0 },
  cell: { flex: 1, flexDirection: 'row' },
  afterGap: { marginLeft: voice.centre.slot },
  afterGapCompact: { marginLeft: voice.centre.slotCompact },
  tab: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: voice.bar.labelGap },
  icon: { width: voice.bar.pillW, height: voice.bar.pillH, alignItems: 'center', justifyContent: 'center' },
  pill: { ...StyleSheet.absoluteFill, borderRadius: voice.bar.pillRadius, backgroundColor: t.color.selection },
  labelCompact: { letterSpacing: 0 },
});
