// Bold Block: the whole app in one design. It owns the shell (background, tab bar, short notes) and hands the shared
// state to five screens. The look lives in this folder; what the app knows and does lives in ../session.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../../features/shared/icons';
import type { ScreenId, VariantProps } from '../../types';
import { inWorkout, type State } from '../session/model';
import { PreviewChrome, StageProvider, useStage } from '../session/stage';
import { useSession, type Act } from '../session/useSession';
import { CoachScreen } from './coach';
import { Drop } from './motion';
import { ExerciseOverlay } from './overlays';
import { PlanScreen } from './plan';
import { ProgressScreen } from './progress';
import { entryBlock } from './progress.tokens';
import { TodayScreen } from './today';
import { blockFor, C, M, R, S, SIZE } from './tokens';
import { Squash, Txt } from './ui';
import { WorkoutScreen } from './workout';

export type ScreenProps = { state: State; act: Act };

const SCREENS = { today: TodayScreen, plan: PlanScreen, workout: WorkoutScreen, coach: CoachScreen, progress: ProgressScreen } as const;
const TABS: readonly { id: ScreenId; label: string; icon: IconName; blob: string; on: string }[] = [
  { id: 'today', label: 'Today', icon: 'sun', blob: C.sun, on: C.ink },
  { id: 'plan', label: 'Plan', icon: 'calendar-days', blob: C.pink, on: C.ink },
  { id: 'workout', label: 'Workout', icon: 'dumbbell', blob: C.tomato, on: C.ink },
  { id: 'coach', label: 'Coach', icon: 'message-circle', blob: C.leaf, on: C.ink },
  { id: 'progress', label: 'Progress', icon: 'trending-up', blob: C.sun, on: C.ink },
];

export default function BoldBlock(props: VariantProps) {
  return <StageProvider><Shell {...props} /></StageProvider>;
}

/** While a set, a rest or the finish is on screen the workout has the whole phone. */
export const isImmersive = (state: State) => state.tab === 'workout' && state.session !== null;

/** Colour behind the status bar, so each screen's top colour runs to the very edge, and the ink that reads on it. */
function skyOf(state: State): { fill: string; ink: string } {
  if (state.tab === 'workout' && state.session) {
    const block = blockFor(state.session.spot.move);
    return { fill: block.fill, ink: block.on };
  }
  if (state.tab === 'today') return { fill: C.cobalt, ink: C.white };
  if (state.tab === 'coach') return { fill: C.leaf, ink: C.ink };
  if (state.tab === 'progress' && !state.history.open) return { fill: C.sun, ink: C.ink };
  const entry = state.tab === 'progress' && state.entries.find((item) => item.id === state.history.entry);
  if (entry) { const block = entryBlock(entry.title, entry.kind); return { fill: block.fill, ink: block.on }; }
  return { fill: C.page, ink: C.ink };
}

function Shell(props: VariantProps) {
  const { state, act, name } = useSession(props);
  const { top } = useStage();
  const Screen = SCREENS[state.tab];
  const sky = skyOf(state);
  const immersive = isImmersive(state);
  return (
    <View testID="t05-root" accessibilityLabel={name} style={[s.root, { backgroundColor: sky.fill }]}>
      <View style={[s.screen, { marginTop: top, backgroundColor: isImmersive(state) ? sky.fill : C.page }]}><Screen key={state.tab} state={state} act={act} /></View>
      {immersive ? null : <TabBar current={state.tab} busy={inWorkout(state)} onSelect={(to) => act({ type: 'go', to })} />}
      <ExerciseOverlay state={state} act={act} />
      <Note state={state} act={act} />
      <PreviewChrome ink={sky.ink} home={immersive ? sky.ink : C.cream} />
    </View>
  );
}

function TabBar({ current, busy, onSelect }: { current: ScreenId; busy: boolean; onSelect: (id: ScreenId) => void }) {
  const { width, bottom, reduceMotion } = useStage();
  const index = TABS.findIndex((tab) => tab.id === current);
  const step = (width - S.x8 * 2) / TABS.length;
  const x = useSharedValue(index * step);
  const hop = useSharedValue(0);
  useEffect(() => {
    x.value = reduceMotion ? index * step : withSpring(index * step, M.heavySpring);
    if (!reduceMotion) hop.value = withSequence(withTiming(1, { duration: M.press }), withSpring(0, M.hopSpring));
  }, [index, step, reduceMotion, x, hop]);
  const blob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { scaleX: 1 + hop.value * 0.35 }, { scaleY: 1 - hop.value * 0.28 }] }));
  return (
    <View accessibilityRole="tablist" style={[s.bar, { paddingBottom: bottom, height: SIZE.tabBar + bottom }]}>
      <Reanimated.View pointerEvents="none" style={[s.blobSlot, { width: step }, blob]}><View style={[s.blob, { backgroundColor: TABS[index].blob }]} /></Reanimated.View>
      {TABS.map((tab) => {
        const selected = tab.id === current;
        return (
          <Squash key={tab.id} testID={`t05-tab-${tab.id}`} accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={tab.id === 'workout' && busy ? 'Workout, in progress' : tab.label}
            onPress={() => onSelect(tab.id)} hold={{ width: step }} style={s.tab}>
            <View style={s.tabIcon}>
              <Icon name={tab.icon} size={SIZE.icon} color={selected ? tab.on : C.cream} />
              {tab.id === 'workout' && busy && !selected ? <View style={s.busy} /> : null}
            </View>
            <Txt as="tab" color={C.cream} numberOfLines={1}>{tab.label}</Txt>
          </Squash>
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
    <View pointerEvents="box-none" style={[s.noteRow, { top: top + S.x4 }]}>
      <Drop key={note.key} from={90} tilt={3}>
        <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={s.note}><Txt as="strong" color={C.cream}>{note.text}</Txt></View>
      </Drop>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  screen: { flex: 1 },
  bar: { flexDirection: 'row', backgroundColor: C.ink, paddingHorizontal: S.x8, borderTopLeftRadius: R.tile, borderTopRightRadius: R.tile, marginTop: -R.tile },
  blobSlot: { position: 'absolute', left: S.x8, top: S.x8, alignItems: 'center' },
  blob: { width: SIZE.tabBlobWidth, height: SIZE.tabBlobHeight, borderRadius: R.full },
  tab: { height: SIZE.tabBar, paddingTop: S.x8, alignItems: 'center', gap: S.x4 },
  tabIcon: { width: SIZE.tabBlobWidth, height: SIZE.tabBlobHeight, alignItems: 'center', justifyContent: 'center' },
  busy: { position: 'absolute', top: S.x4, right: S.x10, width: S.x10, height: S.x10, borderRadius: R.full, backgroundColor: C.tomato },
  noteRow: { position: 'absolute', left: S.gutter, right: S.gutter, alignItems: 'center' },
  note: { minHeight: SIZE.note, justifyContent: 'center', backgroundColor: C.ink, borderRadius: R.tile, paddingHorizontal: S.x20, paddingVertical: S.x12 },
});
