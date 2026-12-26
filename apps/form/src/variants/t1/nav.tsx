// The contents line at the foot of the page. The chosen word is marked by a small leaf that grows from the baseline.
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon, type IconName } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { useDevice } from '../lab/device';
import type { Screen } from '../lab/model';
import { ease, glide, Txt } from './kit';
import { shell } from './shell.tokens';
import { c } from './tokens';

const TABS: readonly { id: Screen; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'sunrise' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' },
  { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'trending-up' },
];

export function TabBar() {
  const { state, act } = useApp();
  const { bottom } = useDevice();
  const current = state.screen === 'history' ? 'progress' : state.screen;
  return (
    <View accessibilityRole="tablist" style={[shell.tabs, { paddingBottom: bottom }]}>
      {TABS.map((tab) => {
        const on = tab.id === current;
        return (
          <Pressable key={tab.id} testID={`t1-tab-${tab.id}`} accessibilityRole="tab" accessibilityLabel={tab.label} aria-selected={on} onPress={() => act({ type: 'go', to: tab.id })} style={shell.tab}>
            {on ? <Sprout /> : null}
            <Icon name={tab.icon} size={24} color={on ? c.green : c.soft} />
            <Txt kind="tab" tone={on ? c.green : c.soft}>{tab.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

function Sprout() {
  const { reduceMotion } = useApp();
  const grow = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { grow.value = reduceMotion ? 1 : withTiming(1, glide(420, ease)); }, [reduceMotion, grow]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - grow.value) * 8 }, { scale: grow.value }] }));
  return (
    <Reanimated.View pointerEvents="none" style={[shell.leaf, style]}>
      <Svg width={34} height={18} viewBox="0 0 34 18"><Path d="M17 17C15 9 9 5 3 5c1 7 7 11 14 12Z" fill={c.leaf} /><Path d="M17 17c1-9 7-14 14-15 0 9-6 14-14 15Z" fill={c.leafLight} /></Svg>
    </Reanimated.View>
  );
}

const NOTICE_MS = 5000;
/** A short note about what just changed, with a way back. It leaves by itself and never covers a control for long. */
export function Notice() {
  const { state, act, reduceMotion } = useApp();
  const { bottom, top } = useDevice();
  const { notice } = state;
  // While paused the help sits low on the page, so the note comes from above instead.
  const paused = state.screen === 'workout' && !!state.session?.pausedAt;
  const inTraining = state.screen === 'workout' && state.session !== null;
  const y = useSharedValue(1);
  useEffect(() => {
    if (!notice) return undefined;
    y.value = reduceMotion ? 0 : 1;
    if (!reduceMotion) y.value = withDelay(20, withTiming(0, glide(420)));
    const timer = setTimeout(() => act({ type: 'dismiss-notice' }), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice, reduceMotion, act, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * (paused ? -120 : 90) }] }));
  if (!notice || state.finished) return null;
  return (
    <Reanimated.View accessibilityLiveRegion="polite" style={[shell.notice, paused ? { top: top + shell.noticeHigh.top } : inTraining ? shell.noticeLow : { bottom: bottom + shell.noticeAbove.bottom }, style]}>
      <Txt kind="body" tone={c.page} style={shell.noticeText}>{notice.text}</Txt>
      {notice.undo ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Undo" onPress={() => act({ type: 'undo-edit' })} style={shell.noticeAction}><Txt kind="strong" tone={c.butter}>Undo</Txt></Pressable>
      ) : null}
    </Reanimated.View>
  );
}
