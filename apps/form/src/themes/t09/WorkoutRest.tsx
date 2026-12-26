// Rest: the sun crosses the sky while the next move shows itself on the hill. Breathe with it, touch it, add time, look
// back at the last set, or go on. It never starts the next set by itself.
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import Reanimated, { runOnJS, useAnimatedReaction, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { EXERCISES, type Exercise, type SetPlan } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { mmss, repsText, REST_STEP, restLeft, setText, useDemo, useNow, type Session } from '../t09t10core/store';
import { Bump, Closer, Figure, Icon, Tick, Txt, useScale09 } from './kit';
import { c, k, size09, sp } from './kit.tokens';
import { ActionRow, Approach, MainBtn, Push, SideBtn } from './WorkoutParts';
import type { Layout, RestStage } from './WorkoutFit';
import { ws } from './Workout.tokens';

/** What was done or comes next. A narrow phone leaves out the word bodyweight so it stays on one line. */
const brief = (exercise: Exercise, set: SetPlan, narrow: boolean) => (narrow && exercise.load === 'none' ? repsText(exercise, set.reps) : setText(exercise, set));

/** True once the rest is over. Set by one timer, so the screen does not redraw every second for it. */
export function useRestReady(session: Session): boolean {
  const { phase, restEndsAt } = session;
  const [ready, setReady] = useState(() => phase === 'rest' && restLeft(session, Date.now()) === 0);
  useEffect(() => {
    if (phase !== 'rest' || restEndsAt === null) { setReady(false); return undefined; }
    const left = restEndsAt - Date.now();
    setReady(left <= 0);
    if (left <= 0) return undefined;
    const timer = setTimeout(() => setReady(true), left);
    return () => clearTimeout(timer);
  }, [phase, restEndsAt]);
  return ready;
}

export function RestScreen({ session, layout, stage, ready, breath, phase }: {
  session: Session; layout: Layout; stage: RestStage; ready: boolean; breath: SharedValue<number>; phase: SharedValue<number>;
}) {
  const { act } = useDemo();
  const { narrow } = useStage();
  const { items, ex, set, draft, last } = session;
  const next = EXERCISES[items[ex].exerciseId];
  const { figure, x, feet } = stage;
  const more = (seconds: number) => act({ type: 'rest-more', seconds, now: Date.now() });
  const less = <SideBtn text={`−${REST_STEP}`} unit="sec" label={`${REST_STEP} seconds less rest`} onPress={() => more(-REST_STEP)} disabled={ready} testID="t09-rest-less" />;
  const extra = <SideBtn text={`+${REST_STEP}`} unit="sec" label={`${REST_STEP} seconds more rest`} onPress={() => more(REST_STEP)} testID="t09-rest-more" />;
  const go = <Bump beat={ready ? 'ready' : 'resting'} style={k.fill}><View style={[ws.row, k.fill]}><MainBtn label={ready ? 'Let’s go' : 'I’m ready'} icon="play" onPress={() => act({ type: 'rest-done' })} testID="t09-rest-done" /></View></Bump>;
  const info = (
    <>
      <View>
        <Txt role="heading" heading>{`Next: ${next.name}`}</Txt>
        <Txt role="strong" color={c.soft}>{`Set ${set + 1} of ${items[ex].sets.length} · ${brief(next, draft, narrow)}`}</Txt>
      </View>
      {last ? <LastSet session={session} last={last} /> : null}
    </>
  );
  return (
    <>
      <View style={{ height: layout.restCrest - layout.sceneTop }} pointerEvents="box-none">
        <View pointerEvents="none" style={[k.absolute, { left: x + figure.left, top: feet - layout.sceneTop + figure.top }]}>
          <Approach beat={next.id} height={figure.size} from={0.7}><Figure exerciseId={next.id} size={figure.size} /></Approach>
        </View>
        <View pointerEvents="none" style={[ws.restWords, { bottom: layout.compact || layout.flow ? -sp.s4 : -sp.s12, width: x - figure.width / 2 - size09.gutter }]}>
          {ready ? <Closer from={0.8} lift={0}><Txt role="hero" heading live>All rested</Txt><Txt role="strong">Go when you like.</Txt></Closer> : <Clock session={session}>{layout.flow ? null : <Breath breath={breath} phase={phase} />}</Clock>}
        </View>
      </View>
      {layout.flow
        ? <ScrollView style={ws.ground} contentContainerStyle={[ws.restInfo, { paddingTop: sp.s32, paddingBottom: sp.s16 }]}>{info}{ready ? null : <Breath breath={breath} phase={phase} />}</ScrollView>
        : <View style={[ws.restInfo, ws.restInfoFit]}>{info}</View>}
      <View style={{ paddingTop: layout.gap }}>
        <ActionRow bottom={layout.actionBottom}>{less}{go}{extra}</ActionRow>
      </View>
    </>
  );
}

function Clock({ session, children }: { session: Session; children: ReactNode }) {
  const { narrow } = useStage();
  const now = useNow(true, 200);
  const left = restLeft(session, now);
  return (
    <>
      <Txt role="strong">Rest</Txt>
      <Bump beat={session.restEndsAt ?? 0} style={ws.start}><Txt role="giant" lines={1} style={[ws.clock, narrow && ws.clockNarrow]} label={`${left} seconds of rest left`}>{mmss(left)}</Txt></Bump>
      {children}
    </>
  );
}

/** The words and a small ring breathe together with the light around the sun. */
function Breath({ breath, phase }: { breath: SharedValue<number>; phase: SharedValue<number> }) {
  const { reduce } = useStage();
  const [inward, setInward] = useState(true);
  useAnimatedReaction(() => phase.value < 4 / 9, (now, before) => { if (now !== before) runOnJS(setInward)(now); });
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: 0.7 + breath.value * 0.6 }] }));
  return (
    <View style={ws.breath}>
      <Reanimated.View style={[ws.breathRing, ring]} />
      <Txt role="strong">{reduce ? 'Breathe slowly' : inward ? 'Breathe in…' : 'and out…'}</Txt>
    </View>
  );
}

function LastSet({ session, last }: { session: Session; last: NonNullable<Session['last']> }) {
  const { act } = useDemo();
  const { narrow } = useStage();
  const { large } = useScale09();
  const exercise = EXERCISES[session.items[last.ex].exerciseId];
  return (
    <Push tone="leaf" onPress={() => act({ type: 'goto', ex: last.ex, set: last.set })} label={`Set ${last.set + 1} of ${exercise.name.toLowerCase()} done: ${setText(exercise, last)}. Go back and change it`} face={[ws.lastSet, narrow && ws.lastSetNarrow]} testID="t09-rest-back">
      {large ? null : <Tick size={sp.s32} />}
      <View style={ws.grow}>
        <Txt role="strong" color={c.leafDeep} live>{`Set ${last.set + 1} done`}</Txt>
        <Txt role="label" color={c.leafDeep}>{brief(exercise, last, narrow)}</Txt>
      </View>
      <View style={ws.change}><Icon name="undo-2" size={size09.iconSmall} color={c.leafDeep} /><Txt role="label" color={c.leafDeep}>Change</Txt></View>
    </Push>
  );
}
