// The four tabs. The one that is open sits on a soft light; the light slides to the next one when it changes.
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../../shared/icons';
import { fadeTiming, haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { T, useFlowEnv } from '../kit';
import type { PageId } from './model';
import { grounds, voice } from './tokens';
import { faceOf, hidden, keysFor, stateOf } from './ui';

const TABS: readonly { id: PageId; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' }, { id: 'progress', label: 'Progress', icon: 'trending-up' },
];
const b = voice.bar;

/** `gap` leaves the middle free for a coach that stands in the bar. */
export function AppBar({ page, onGo, gap }: { page: PageId; onGo: (page: PageId) => void; gap?: boolean }) {
  const { width, compact } = useFlowEnv();
  const reduce = useReduceMotion();
  const slot = gap ? (compact ? voice.centre.slotCompact : voice.centre.slot) : 0;
  const each = (Math.min(width, voice.columnMax) - slot) / TABS.length;
  const index = TABS.findIndex((tab) => tab.id === page);
  const at = each * index + (index > 1 ? slot : 0) + (each - b.pillW) / 2;
  const x = useSharedValue(at);
  useEffect(() => { x.value = reduce ? withTiming(at, fadeTiming(true)) : withSpring(at, voice.motion.settle); }, [at, reduce, x]);
  const light = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View style={s.bar} accessibilityRole="tablist" testID="voice-tabs">
      <Animated.View pointerEvents="none" style={[s.light, light]} />
      {TABS.map((tab, place) => {
        const press = () => { haptic('selection'); onGo(tab.id); };
        return (
          <Pressable key={tab.id} testID={`voice-tab-${tab.id}`} accessibilityRole="tab" accessibilityLabel={tab.label} {...stateOf({ selected: tab.id === page })} {...keysFor(press)}
            onPress={press} style={[s.tab, gap && place === 2 ? { marginLeft: slot } : null]}>
            <View {...hidden} style={s.icon}><Icon name={tab.icon} size={b.icon} color={tab.id === page ? grounds.page.ink : grounds.page.soft} /></View>
            <T role="caption" fixed numberOfLines={1} style={[faceOf('caption'), { color: tab.id === page ? grounds.page.ink : grounds.page.soft }]}>{tab.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', height: b.height },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: b.labelGap },
  icon: { height: b.pillH, justifyContent: 'center' },
  light: { position: 'absolute', left: 0, top: (b.height - b.pillH - b.labelGap - 18) / 2, width: b.pillW, height: b.pillH, borderRadius: b.pillRadius, backgroundColor: grounds.page.raisedStrong },
});
