// A floating dock. The light under the chosen tab slides across with momentum and stretches while it travels.
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon, type IconName } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { useDevice } from '../lab/device';
import type { Screen } from '../lab/model';
import { spring, Txt } from './kit';
import { dock, shell } from './shell.tokens';
import { c } from './tokens';

const TABS: readonly { id: Screen; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' },
  { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' },
];
/** The dock outlives each screen, so the light remembers where it came from. */
export function TabBar() {
  const { state, act, reduceMotion } = useApp();
  const { bottom, width } = useDevice();
  const current = state.screen === 'history' ? 'progress' : state.screen;
  const index = TABS.findIndex((tab) => tab.id === current);
  const size = Math.min(dock.tab, (width - 24) / TABS.length);
  const lead = useSharedValue(index);
  const trail = useSharedValue(index);
  useEffect(() => {
    lead.value = reduceMotion ? index : withSpring(index, spring('snap'));
    trail.value = reduceMotion ? index : withSpring(index, spring('swing'));
  }, [index, reduceMotion, lead, trail]);
  const blob = useAnimatedStyle(() => {
    const from = Math.min(lead.value, trail.value);
    const to = Math.max(lead.value, trail.value);
    return { width: size * (to - from + 1), transform: [{ translateX: from * size }] };
  });
  return (
    <View pointerEvents="box-none" style={[shell.dockRow, { paddingBottom: Math.max(bottom, dock.lift) }]}>
      <View pointerEvents="none" aria-hidden style={shell.dockFade}>
        <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 1 1"><Defs><LinearGradient id="t2dock" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.night} stopOpacity={0} /><Stop offset="0.55" stopColor={c.night} stopOpacity={0.94} /><Stop offset="1" stopColor={c.night} /></LinearGradient></Defs><Rect width="1" height="1" fill="url(#t2dock)" /></Svg>
      </View>
      <View accessibilityRole="tablist" style={shell.dock}>
        <Reanimated.View pointerEvents="none" style={[shell.blob, blob]} />
        {TABS.map((tab) => {
          const on = tab.id === current;
          const tone = on ? c.lime : c.soft;
          return (
            <Pressable key={tab.id} testID={`t2-tab-${tab.id}`} accessibilityRole="tab" accessibilityLabel={tab.label} aria-selected={on} onPress={() => act({ type: 'go', to: tab.id })} style={[shell.tab, { width: size }]}>
              <Icon name={tab.icon} size={23} color={tone} />
              <Txt kind="tab" tone={tone}>{tab.label}</Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Long enough to read, and longer when there is something to press. */
const noticeMs = (undo: boolean) => (undo ? 5000 : 3500);
/** A short note about what just changed, with a way back. It rises just above the dock, and only Undo takes a tap. */
export function Notice() {
  const { state, act, reduceMotion } = useApp();
  const { bottom } = useDevice();
  const { notice } = state;
  const y = useSharedValue(1);
  useEffect(() => {
    if (!notice) return undefined;
    y.value = reduceMotion ? 0 : 1;
    if (!reduceMotion) y.value = withSpring(0, spring('swing'));
    const timer = setTimeout(() => act({ type: 'dismiss-notice' }), noticeMs(notice.undo));
    return () => clearTimeout(timer);
  }, [notice, reduceMotion, act, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * 90 }] }));
  // In a workout the page already shows the change, and nothing may cover the numbers.
  if (!notice || state.finished || (state.screen === 'workout' && state.session)) return null;
  return (
    <Reanimated.View pointerEvents="box-none" accessibilityLiveRegion="polite" style={[shell.notice, { bottom: Math.max(bottom, dock.lift) + dock.above }, style]}>
      <Txt kind="choice" tone={c.night} pointerEvents="none" style={shell.noticeText}>{notice.text}</Txt>
      {notice.undo ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Undo" onPress={() => act({ type: 'undo-edit' })} style={shell.noticeAction}><Txt kind="strong" tone={c.lime}>Undo</Txt></Pressable>
      ) : <View style={shell.noticePad} />}
    </Reanimated.View>
  );
}
