// The contents line at the foot of the page. The chosen word is marked by a small leaf that grows from the baseline.
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Reanimated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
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
            {on ? <Mark /> : null}
            <Icon name={tab.icon} size={24} color={on ? c.green : c.soft} />
            <Txt kind="tab" tone={on ? c.green : c.soft}>{tab.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const MARK = 38;
/** The chosen page is marked the way the rest of the design marks a choice: one stroke of the pen. */
function Mark() {
  const { reduceMotion } = useApp();
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { p.value = reduceMotion ? 1 : withTiming(1, glide(420, ease)); }, [reduceMotion, p]);
  const line = useAnimatedProps(() => ({ strokeDashoffset: MARK * (1 - p.value) }));
  return (
    <View pointerEvents="none" style={shell.mark}>
      <Svg width={36} height={8}><AnimatedPath animatedProps={line} d="M2 5C10 2 22 6 34 3" stroke={c.clay} strokeWidth={3} strokeLinecap="round" fill="none" strokeDasharray={[MARK, MARK]} /></Svg>
    </View>
  );
}

/** Long enough to read, and longer when there is something to press. */
const noticeMs = (undo: boolean) => (undo ? 5000 : 3500);
/** A short note about what just changed, with a way back. It rises just above the tabs, and only Undo takes a tap: the rest lets it through. */
export function Notice() {
  const { state, act, reduceMotion } = useApp();
  const { bottom } = useDevice();
  const { notice } = state;
  const y = useSharedValue(1);
  useEffect(() => {
    if (!notice) return undefined;
    y.value = reduceMotion ? 0 : 1;
    if (!reduceMotion) y.value = withDelay(20, withTiming(0, glide(420)));
    const timer = setTimeout(() => act({ type: 'dismiss-notice' }), noticeMs(notice.undo));
    return () => clearTimeout(timer);
  }, [notice, reduceMotion, act, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * 90 }] }));
  // In a workout the page already shows the change, and nothing may cover the numbers.
  if (!notice || state.finished || (state.screen === 'workout' && state.session)) return null;
  return (
    <Reanimated.View pointerEvents="box-none" accessibilityLiveRegion="polite" style={[shell.notice, { bottom: bottom + shell.noticeAbove.bottom }, style]}>
      <Txt kind="body" tone={c.page} pointerEvents="none" style={shell.noticeText}>{notice.text}</Txt>
      {notice.undo ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Undo" onPress={() => act({ type: 'undo-edit' })} style={shell.noticeAction}><Txt kind="strong" tone={c.butter}>Undo</Txt></Pressable>
      ) : null}
    </Reanimated.View>
  );
}
