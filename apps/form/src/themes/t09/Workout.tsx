// The Workout tab. Opening it never starts anything: it shows what is ready and asks. Once started, a set, its rest and
// the last look share one sky, one sun and one road, so moving between them feels like one walk.
import { useMemo } from 'react';
import { View } from 'react-native';
import { EXERCISES } from '../t09t10core/data';
import { useStage } from '../t09t10core/stage';
import { elapsedSeconds, mmss, plural, sessionCounts, useDemo, useNow, type Session } from '../t09t10core/store';
import { Closer, Icon, Press, RoundBtn, Txt, useScale09 } from './kit';
import { c, k, size09, sp } from './kit.tokens';
import { restStage, setStage, useWorkoutLayout, type Layout } from './WorkoutFit';
import { Cheer } from './WorkoutCheer';
import { FinishScreen } from './WorkoutFinish';
import { ActionRow, MainBtn, SideBtn } from './WorkoutParts';
import { PauseScreen } from './WorkoutPause';
import { Rail } from './WorkoutRail';
import { ReadyScreen } from './WorkoutReady';
import { RestScreen, useRestReady } from './WorkoutRest';
import { SetScreen } from './WorkoutSet';
import { Sky, useRestLight } from './WorkoutSky';
import { ws } from './Workout.tokens';

export function WorkoutScreen() {
  const { state } = useDemo();
  const { session, finishedId, history } = state;
  if (session) return session.pausedAt === null ? <Live session={session} /> : <PauseScreen session={session} />;
  const record = finishedId ? history.find((entry) => entry.id === finishedId) : undefined;
  return record ? <FinishScreen record={record} /> : <ReadyScreen />;
}

function Live({ session }: { session: Session }) {
  const { act } = useDemo();
  const { width, top } = useStage();
  const { phase, items, ex, restEndsAt, restTotal } = session;
  const { exerciseId } = items[ex];
  const { area, load } = EXERCISES[exerciseId];
  const layout = useWorkoutLayout(load !== 'none');
  const set = useMemo(() => setStage(exerciseId, layout), [exerciseId, layout]);
  const rest = useMemo(() => restStage(exerciseId, layout), [exerciseId, layout]);
  const ready = useRestReady(session);
  const light = useRestLight(restEndsAt, restTotal, ready);
  const mode = phase === 'active' ? 'set' : phase;
  const { restCrest, sceneTop, height, flow, compact } = layout;
  const doneCrest = restCrest - (compact ? sp.s12 : 0);
  const room = doneCrest - sceneTop;
  const sun = mode === 'done' ? { x: width / 2, y: sceneTop + room * 0.5, d: Math.min(170, room * 0.56) } : flow ? { ...set.sun, y: height * 1.4 } : set.sun;
  return (
    <View style={ws.screen} testID="t09-session">
      <Sky mode={mode} area={area} sun={sun} crest={mode === 'set' ? (flow ? height : set.crest) : mode === 'done' ? doneCrest : restCrest} crestX={mode === 'done' ? width / 2 : set.x} rest={rest} progress={light.progress} breath={light.breath} ready={ready} />
      <View style={{ height: top }} />
      <TopBar session={session} />
      <Rail session={session} height={layout.railHeight} onGo={(nextEx, nextSet) => act({ type: 'goto', ex: nextEx, set: nextSet })} />
      {phase === 'rest' ? <RestScreen session={session} layout={layout} stage={rest} ready={ready} breath={light.breath} phase={light.phase} />
        : phase === 'done' ? <AllDone session={session} layout={layout} /> : <SetScreen session={session} layout={layout} stage={set} />}
      <Cheer session={session} layout={layout} />
    </View>
  );
}

function TopBar({ session }: { session: Session }) {
  const { act } = useDemo();
  const { narrow } = useStage();
  const { scale } = useScale09();
  const now = useNow(true, 500);
  const seconds = elapsedSeconds(session, now);
  const short = scale > (narrow ? 1 : 1.25);
  return (
    <View style={ws.bar}>
      <RoundBtn icon="arrow-left" label="Back to Today. Your workout keeps going" onPress={() => act({ type: 'tab', to: 'today' })} testID="t09-back" />
      <View style={ws.barMiddle}>
        <Txt role="hero" style={ws.tabular} label={`${plural(Math.floor(seconds / 60), 'minute')} so far`}>{mmss(seconds)}</Txt>
      </View>
      <Press onPress={() => act({ type: 'pause', now: Date.now() })} label="Pause" testID="t09-pause" style={short ? [k.round, ws.white] : ws.pausePill}>
        <Icon name="pause" size={size09.iconSmall} color={c.ink} />{short ? null : <Txt role="strong">Pause</Txt>}
      </Press>
    </View>
  );
}

/** Every set is logged. Finishing is still the person's choice, and they can look back first. */
function AllDone({ session, layout }: { session: Session; layout: Layout }) {
  const { act } = useDemo();
  const { total } = sessionCounts(session);
  const { last } = session;
  return (
    <>
      <View style={{ height: layout.restCrest - layout.sceneTop }} pointerEvents="none" />
      <View style={[k.fill, k.gutter, ws.allDone]}>
        <Closer from={0.8} lift={0}><Txt role={layout.compact ? 'title' : 'hero'} heading align="center" live>Every set is done!</Txt></Closer>
        <Txt align="center">{layout.compact ? 'Finish to save it, or step back to change a set.' : `All ${total} of them. Finish to save your workout, or step back to change a set.`}</Txt>
      </View>
      <View style={{ paddingTop: sp.s8 }}>
        <ActionRow bottom={layout.actionBottom}>
          <SideBtn icon="chevron-left" label="Back to the last set" onPress={() => (last ? act({ type: 'goto', ex: last.ex, set: last.set }) : act({ type: 'step', delta: -1 }))} />
          <MainBtn label="Finish workout" icon="flag" onPress={() => act({ type: 'finish', now: Date.now() })} testID="t09-finish" />
        </ActionRow>
      </View>
    </>
  );
}
