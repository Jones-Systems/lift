// Precision Grid: the whole app in one design. It owns the shell (page, tab bar, short notes) and hands the shared
// state to five screens. The look lives in this folder; what the app knows and does lives in ../session.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../../features/shared/icons';
import type { ScreenId, VariantProps } from '../../types';
import { inWorkout, type State } from '../session/model';
import { PreviewChrome, StageProvider, useStage } from '../session/stage';
import { useSession, type Act } from '../session/useSession';
import { CoachScreen } from './coach';
import { Dot } from './dots';
import { Align, Glide } from './motion';
import { ExerciseOverlay } from './overlays';
import { PlanScreen } from './plan';
import { ProgressScreen } from './progress';
import { TodayScreen } from './today';
import { C, G, R, SIZE } from './tokens';
import { Tap, Txt } from './ui';
import { WorkoutScreen } from './workout';

export type ScreenProps = { state: State; act: Act };

const SCREENS = { today: TodayScreen, plan: PlanScreen, workout: WorkoutScreen, coach: CoachScreen, progress: ProgressScreen } as const;
const TABS: readonly { id: ScreenId; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' },
  { id: 'workout', label: 'Workout', icon: 'dumbbell' }, { id: 'coach', label: 'Coach', icon: 'message-circle' },
  { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' },
];

export default function PrecisionGrid(props: VariantProps) {
  return <StageProvider><Shell {...props} /></StageProvider>;
}

/** While a set, a rest or the finish is on screen the workout has the whole phone. */
export const isImmersive = (state: State) => state.tab === 'workout' && state.session !== null;

/** Resting turns the whole phone red; everything else is white. */
const isRed = (state: State) => isImmersive(state) && state.session?.status === 'resting';

function Shell(props: VariantProps) {
  const { state, act, name } = useSession(props);
  const { top } = useStage();
  const Screen = SCREENS[state.tab];
  const immersive = isImmersive(state);
  const red = isRed(state);
  return (
    <View testID="t06-root" accessibilityLabel={name} style={[s.root, { backgroundColor: red ? C.red : C.page }]}>
      <View style={[s.screen, { paddingTop: top }]}><Screen key={state.tab} state={state} act={act} /></View>
      {immersive ? null : <TabBar current={state.tab} busy={inWorkout(state)} onSelect={(to) => act({ type: 'go', to })} />}
      <ExerciseOverlay state={state} act={act} />
      <Note state={state} act={act} />
      <PreviewChrome ink={red ? C.white : C.ink} />
    </View>
  );
}

function TabBar({ current, busy, onSelect }: { current: ScreenId; busy: boolean; onSelect: (id: ScreenId) => void }) {
  const { width, bottom } = useStage();
  const index = TABS.findIndex((tab) => tab.id === current);
  const step = (width - G.m2 * 2) / TABS.length;
  return (
    <View accessibilityRole="tablist" style={[s.bar, { paddingBottom: bottom, height: SIZE.tabBar + bottom }]}>
      <Glide x={G.m2 + index * step + (step - SIZE.tabDot) / 2} style={s.tabDot}><Dot size={SIZE.tabDot} color={C.red} /></Glide>
      {TABS.map((tab) => {
        const selected = tab.id === current;
        return (
          <Tap key={tab.id} testID={`t06-tab-${tab.id}`} accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={tab.id === 'workout' && busy ? 'Workout, in progress' : tab.label}
            onPress={() => onSelect(tab.id)} hold={{ width: step }} style={s.tab}>
            <View>
              <Icon name={tab.icon} size={SIZE.icon} color={selected ? C.ink : C.quiet} />
              {tab.id === 'workout' && busy && !selected ? <Dot size={SIZE.tabDot} color={C.red} breathe style={s.busy} /> : null}
            </View>
            <Txt as="tab" color={selected ? C.ink : C.quiet} numberOfLines={1}>{tab.label}</Txt>
          </Tap>
        );
      })}
    </View>
  );
}

const NOTE_MS = 4200;
function Note({ state, act }: ScreenProps) {
  const { top } = useStage();
  const note = state.note;
  useEffect(() => {
    if (!note) return undefined;
    const id = setTimeout(() => act({ type: 'clear-note' }), NOTE_MS);
    return () => clearTimeout(id);
  }, [note, act]);
  if (!note) return null;
  return (
    <View pointerEvents="box-none" style={[s.noteRow, { top: top + G.m1 }]}>
      <Align key={note.key} y={-G.m16}>
        <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={s.note}><Dot size={SIZE.tabDot} color={C.redSoft} enter /><Txt as="strong" color={C.white} style={s.noteText}>{note.text}</Txt></View>
      </Align>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  screen: { flex: 1 },
  bar: { flexDirection: 'row', backgroundColor: C.white, paddingHorizontal: G.m2 },
  tabDot: { position: 'absolute', left: 0, top: 0 },
  tab: { height: SIZE.tabBar, paddingTop: G.m3, alignItems: 'center', gap: G.m1 },
  busy: { position: 'absolute', top: -G.m1, right: -G.m2 },
  noteRow: { position: 'absolute', left: G.gutter, right: G.gutter, alignItems: 'center' },
  note: { minHeight: SIZE.note, flexDirection: 'row', alignItems: 'center', gap: G.m3, backgroundColor: C.ink, borderRadius: R.full, paddingHorizontal: G.m5, paddingVertical: G.m3 },
  noteText: { flexShrink: 1 },
});
