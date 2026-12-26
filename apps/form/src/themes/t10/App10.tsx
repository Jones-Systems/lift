// T10 Luminous Pulse, "Twilight": the whole app in this theme. Opened by the gallery for theme 10 only.
import { useEffect, useState } from 'react';
import { StatusBar, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { ScreenId, VariantProps } from '../../types';
import { SheetHost } from '../t09t10core/sheet';
import { PreviewChrome, StageProvider, useStage } from '../t09t10core/stage';
import { DemoProvider, useDemo } from '../t09t10core/store';
import { ease, Halo, Icon, Notice10, Press, Sheet10, Sky, Txt, useScale10, type IconName, type Mood } from './kit';
import { dissolve, g, k, size10, type10 } from './kit.tokens';
import { CoachScreen } from './Coach';
import { HistoryScreen } from './History';
import { PlanScreen } from './Plan';
import { ProgressScreen } from './Progress';
import { TodayScreen } from './Today';
import { WorkoutScreen } from './Workout';

const TABS: readonly { id: ScreenId; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'sparkles' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'activity' },
  { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'trending-up' },
];

export default function App10({ initialScreen = 'today', initialState, onScreenChange }: VariantProps) {
  return (
    <StageProvider>
      <DemoProvider tab={initialScreen} preview={initialState} onScreenChange={onScreenChange}>
        <SheetHost Frame={Sheet10}><Shell /></SheetHost>
      </DemoProvider>
    </StageProvider>
  );
}

function Shell() {
  const { state } = useDemo();
  const { top, bottom } = useStage();
  const { tab, page, session, finishedId } = state;
  const focused = tab === 'workout' && !!session;
  const Screen = tab === 'today' ? TodayScreen : tab === 'plan' ? PlanScreen : tab === 'workout' ? WorkoutScreen : tab === 'coach' ? CoachScreen
    : page === 'main' ? ProgressScreen : HistoryScreen;
  const mood: Mood = finishedId ? 'bright' : focused ? (session.phase === 'rest' || session.pausedAt !== null ? 'rest' : 'lift') : 'evening';
  return (
    <View style={k.app} testID="t10-app">
      <StatusBar barStyle="light-content" />
      <Sky lean={focused ? 0.5 + ((session.beat % 2) - 0.5) * 0.3 : TABS.findIndex((item) => item.id === tab) / 4} mood={mood} />
      <View style={[k.fill, focused || finishedId ? null : dissolve(top, bottom + size10.dock / 2)]}><Screen /></View>
      {focused || finishedId ? null : <Dock />}
      <Notice10 bottom={bottom} />
      <PreviewChrome ink={g.white} />
    </View>
  );
}

/** A floating dock with one light in it. Choosing a tab sends the light there. */
function Dock() {
  const { state, act } = useDemo();
  const { bottom, width } = useStage();
  const { of } = useScale10();
  const [wide, setWide] = useState(width - 24);
  const index = TABS.findIndex((tab) => tab.id === state.tab);
  const at = useSharedValue(index);
  const { reduce } = useStage();
  useEffect(() => { at.value = reduce ? index : withTiming(index, { duration: 460, easing: ease }); }, [index, reduce, at]);
  const cell = (wide - 8) / TABS.length;
  const spot = useAnimatedStyle(() => ({ transform: [{ translateX: 4 + at.value * cell + cell / 2 - 48 }] }));
  const bar = useAnimatedStyle(() => ({ transform: [{ translateX: 4 + at.value * cell + cell / 2 - 14 }] }));
  return (
    <View accessibilityRole="tablist" onLayout={(event) => setWide(event.nativeEvent.layout.width)} style={[k.dock, { bottom: bottom + 2 }]}>
      <View pointerEvents="none" style={k.dockLight}>
        <Reanimated.View style={[k.dockSpot, spot]}><Halo size={96} color={g.mint} opacity={0.5} /></Reanimated.View>
        <Reanimated.View style={[k.dockBar, bar]} />
      </View>
      {TABS.map((tab, i) => (
        <View key={tab.id} style={k.fill}>
          <Press role="tab" selected={i === index} label={tab.id === 'workout' && state.session ? 'Workout, in progress' : tab.label} testID={`tab-${tab.id}`} radius={30} ring={g.clear}
            onPress={() => act({ type: 'tab', to: tab.id })} style={k.dockItem}>
            <Icon name={tab.icon} size={size10.icon} color={i === index ? g.mint : g.soft} />
            {tab.id === 'workout' && state.session ? <View style={k.dockLive} /> : null}
            <Txt role="tab" color={i === index ? g.ink : g.soft} lines={1} style={{ fontSize: Math.min(type10.tab.fontSize * of('tab'), width / size10.tabFit) }}>{tab.label}</Txt>
          </Press>
        </View>
      ))}
    </View>
  );
}
