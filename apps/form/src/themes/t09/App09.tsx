// T9 Clear Access, "Daylight": the whole app in this theme. Opened by the gallery for theme 09 only.
import { StatusBar, View } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import type { ScreenId, VariantProps } from '../../types';
import { SheetHost } from '../t09t10core/sheet';
import { PreviewChrome, StageProvider, useStage } from '../t09t10core/stage';
import { DemoProvider, useDemo } from '../t09t10core/store';
import { AaProvider, Icon, Notice09, Press, Sheet09, Txt, useCloser, useScale09, type IconName } from './kit';
import { c, k, size09, type09 } from './kit.tokens';
import { CoachScreen } from './Coach';
import { HistoryScreen } from './History';
import { PlanScreen } from './Plan';
import { ProgressScreen } from './Progress';
import { TodayScreen } from './Today';
import { WorkoutScreen } from './Workout';

const TABS: readonly { id: ScreenId; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'sun' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' },
  { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' },
];

export default function App09({ initialScreen = 'today', initialState, onScreenChange }: VariantProps) {
  return (
    <StageProvider>
      <AaProvider>
        <DemoProvider tab={initialScreen} preview={initialState} onScreenChange={onScreenChange}>
          <SheetHost Frame={Sheet09}><Shell /></SheetHost>
        </DemoProvider>
      </AaProvider>
    </StageProvider>
  );
}

function Shell() {
  const { state } = useDemo();
  const { tab, page, session } = state;
  // During a workout the whole screen belongs to the workout; its own Back button leaves it running.
  const focused = tab === 'workout' && !!session;
  const Screen = tab === 'today' ? TodayScreen : tab === 'plan' ? PlanScreen : tab === 'workout' ? WorkoutScreen : tab === 'coach' ? CoachScreen
    : page === 'main' ? ProgressScreen : HistoryScreen;
  return (
    <View style={k.app} testID="t09-app">
      <StatusBar barStyle={tab === 'progress' && page === 'main' ? 'light-content' : 'dark-content'} />
      <View style={k.fill}><Screen /></View>
      {focused || state.finishedId ? null : <TabBar />}
      <Notice09 />
      <PreviewChrome ink={tab === 'progress' && page === 'main' ? c.white : c.ink} foot={c.ink} />
    </View>
  );
}

function TabBar() {
  const { state, act } = useDemo();
  const { bottom, compact } = useStage();
  return (
    <View accessibilityRole="tablist" style={[k.tabBar, { paddingBottom: bottom, minHeight: (compact ? size09.tabCompact : size09.tab) + bottom }]}>
      {TABS.map((tab) => <Tab key={tab.id} {...tab} on={state.tab === tab.id} live={tab.id === 'workout' && !!state.session} onPress={() => act({ type: 'tab', to: tab.id })} />)}
    </View>
  );
}
/** The chosen tab's sun swells up behind it. */
function Tab({ id, label, icon, on, live, onPress }: { id: ScreenId; label: string; icon: IconName; on: boolean; live: boolean; onPress: () => void }) {
  const near = useCloser(on);
  const { width } = useStage();
  const { of } = useScale09();
  const sun = useAnimatedStyle(() => ({ opacity: near.value > 0.02 ? 1 : 0, transform: [{ scale: near.value }] }));
  const lift = useAnimatedStyle(() => ({ transform: [{ scale: 1 + near.value * 0.1 }] }));
  return (
    <View style={k.fill}>
      <Press role="tab" selected={on} label={live ? `${label}, in progress` : label} onPress={onPress} testID={`tab-${id}`} style={k.tab}>
        <View style={k.tabDisc}>
          <Reanimated.View style={[k.tabSun, sun]} />
          <Reanimated.View style={lift}><Icon name={icon} size={size09.icon} color={c.ink} /></Reanimated.View>
          {live ? <View style={k.tabLive} /> : null}
        </View>
        <Txt role="tab" color={on ? c.ink : c.soft} lines={1} style={{ fontSize: Math.min(type09.tab.fontSize * of('tab'), width / size09.tabFit) }}>{label}</Txt>
      </Press>
    </View>
  );
}
