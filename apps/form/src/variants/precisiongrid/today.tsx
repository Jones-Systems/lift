// Today: the week as dots, today's workout written as its score, one big round Start on a floor of dots, and the group's
// shared field where one place is yours. The same page follows a workout under way and is proud of one that is done.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { countSets, exercise, GROUP, grouped, movesWeight, plural, clock, TODAY_ID, UPCOMING, WEEK } from '../session/catalog';
import { elapsedSeconds, inWorkout, isPaused, loggedAt, moveSets, spotLabel } from '../session/model';
import { RevealScroll, useSeen } from '../session/reveal';
import { useStage } from '../session/stage';
import { useNow } from '../session/useSession';
import type { RigMode } from '../session/useRig';
import { Dot, DotField } from './dots';
import { Mover } from './figure';
import type { ScreenProps } from './index';
import { Align, Swell } from './motion';
import { ROOMY } from './plan.tokens';
import { Score } from './score';
import { Floor } from './today-floor';
import { TODAY as T } from './today.tokens';
import { WeekLine } from './today-week';
import { C, G, R } from './tokens';
import { Tap, Txt } from './ui';

/** Large text: things stack, and pictures give way to words. */
const useRoomy = () => useStage().fontScale > ROOMY;

export function TodayScreen({ state, act }: ScreenProps) {
  const large = useRoomy();
  const going = inWorkout(state);
  const done = !going && state.doneToday !== null;
  const hero = going ? <UnderWay state={state} act={act} /> : done ? <Done state={state} act={act} /> : <Ahead state={state} act={act} />;
  return (
    <RevealScroll contentContainerStyle={s.page}>
      <WeekLine selected={state.day} onSelect={(id) => act({ type: 'day', id })} doneToday={state.doneToday !== null} enter />
      <DayNote state={state} act={act} />
      {hero}
      <Group done={state.groupDone} mine={state.doneToday !== null} />
      <ComingUp act={act} stacked={large} />
      <Snack />
    </RevealScroll>
  );
}

/** One line about the day under the red dot. Other days offer a way into the plan. */
function DayNote({ state, act }: ScreenProps) {
  const day = WEEK.find((item) => item.id === state.day) ?? WEEK[2];
  const here = day.id === TODAY_ID;
  const text = here ? (state.doneToday ? 'Done for today.' : state.plan.why) : day.note;
  return (
    <Align key={day.id} x={G.m6} style={s.note}>
      <Txt as="small" color={C.quiet} accessibilityLiveRegion="polite" style={s.noteText}><Txt as="smallStrong">{here ? 'Today' : day.long.split(',')[0]}</Txt>{'  '}{text}</Txt>
      {here ? null : <Tap accessibilityLabel={`See ${day.long} in your plan`} onPress={() => act({ type: 'go', to: 'plan' })} style={s.link}><Txt as="smallStrong" color={C.redDeep}>See it</Txt></Tap>}
    </Align>
  );
}

/* ---------------- the workout, before, during and after ---------------- */

function Ahead({ state, act }: ScreenProps) {
  const large = useRoomy();
  const [shown, setShown] = useState(0);
  const { plan } = state;
  const at = Math.min(shown, plan.moves.length - 1);
  const move = plan.moves[at];
  const start = <BigRound label="Start" spoken={`Start ${plan.title}`} hint="Shows what is in it before anything begins" onPress={() => act({ type: 'go', to: 'workout' })} />;
  const stage = (
    <Scene exerciseId={move.exercise} action={start}>
      <Txt as="small" color={C.quiet}>{at === 0 ? 'First up' : at === plan.moves.length - 1 ? 'To finish' : 'Then'}</Txt>
      <Txt as="lead">{exercise(move.exercise).name}</Txt>
    </Scene>
  );
  const score = <Score moves={plan.moves} labels current={{ move: at, set: 0 }} onPick={(spot) => setShown(spot.move)} enter style={s.score} />;
  return (
    <View>
      <Title text={plan.title} below={`${plan.minutes} minutes, ${plural(plan.moves.length, 'exercise')}`} />
      {large ? <>{stage}{score}</> : <>{score}{stage}</>}
    </View>
  );
}

function UnderWay({ state, act }: ScreenProps) {
  const large = useRoomy();
  const label = spotLabel(state);
  const session = state.session;
  if (!label || !session) return null;
  const stage = (
    <Scene exerciseId={state.plan.moves[session.spot.move].exercise} action={<BigRound label={'Back to\nworkout'} spoken="Back to workout" onPress={() => act({ type: 'go', to: 'workout' })} />}>
      <RunningTime state={state} act={act} />
      <Txt as="small" color={C.quiet}>{session.logged.length} of {plural(moveSets(state.plan), 'set')} done</Txt>
    </Scene>
  );
  const score = <Score moves={state.plan.moves} labels done={(move, set) => loggedAt(session, { move, set }) !== null} current={session.spot} enter style={s.score} />;
  return (
    <View>
      <Title text={label.set} below={label.exercise} belowAs="heading" />
      {large ? <>{stage}{score}</> : <>{score}{stage}</>}
    </View>
  );
}

function RunningTime({ state }: ScreenProps) {
  const paused = isPaused(state.session);
  const now = useNow(!paused, 500);
  if (!state.session) return null;
  const time = clock(elapsedSeconds(state.session, now));
  return <Txt as="title" accessibilityLabel={paused ? `Paused at ${time}` : `${time} so far`}>{time}</Txt>;
}

function Done({ state, act }: ScreenProps) {
  const large = useRoomy();
  const entry = state.entries.find((item) => item.id === state.doneToday);
  if (!entry) return null;
  const kg = movesWeight(entry.moves);
  const open = () => { act({ type: 'go', to: 'progress' }); act({ type: 'history', change: { open: true, entry: entry.id } }); };
  const stage = (
    <Scene exerciseId={entry.moves[0].exercise} mode="cheer" action={<BigRound label={'See your\nworkout'} spoken="See your workout in your history" tone="ink" onPress={open} />}>
      <Txt as="small" color={C.quiet}>{entry.title}</Txt>
      <Txt as="lead">{kg > 0 ? `${grouped(kg)} kg lifted` : 'All with your own weight'}</Txt>
    </Scene>
  );
  const score = <Score moves={entry.moves} labels enter style={s.score} />;
  return (
    <View>
      <Title text="Done for today" below={`${plural(entry.minutes, 'minute')}, ${plural(countSets(entry.moves), 'set')}. Lovely work.`} />
      {large ? <>{stage}{score}</> : <>{score}{stage}</>}
    </View>
  );
}

function Title({ text, below, belowAs = 'body' }: { text: string; below: string; belowAs?: 'body' | 'heading' }) {
  const { compact } = useStage();
  return (
    <Align x={G.m8} style={s.title}>
      <Txt as={compact ? 'title' : 'figure'} accessibilityRole="header">{text}</Txt>
      <Txt as={belowAs} color={belowAs === 'body' ? C.quiet : C.ink}>{below}</Txt>
    </Align>
  );
}

/** The figure on its floor, with the round action standing beside it where a thumb rests. */
function Scene({ exerciseId, mode = 'play', action, children }: { exerciseId: string; mode?: RigMode; action: ReactNode; children: ReactNode }) {
  const { width, compact } = useStage();
  const large = useRoomy();
  const tall = compact ? T.stageCompact : T.stage;
  const wide = Math.round((width - G.gutter) * T.figureShare);
  if (large) {
    return (
      <View style={s.largeScene}>
        <View style={s.largeRow}>
          <Swell key={exerciseId}><Mover exerciseId={exerciseId} mode={mode} width={Math.min(T.largeFigure, width / 3)} height={T.largeFigure} floor={false} /></Swell>
          {action}
        </View>
        <View>{children}</View>
      </View>
    );
  }
  return (
    <View style={{ height: tall }}>
      <Floor key={`${exerciseId}-floor`} width={width} from={wide / 2} style={[s.floor, { top: tall - T.floorTall }]} />
      <Swell key={exerciseId} style={s.figure}><Mover exerciseId={exerciseId} mode={mode} width={wide} height={tall - T.floorTall + T.feet} floor={false} /></Swell>
      <View style={[s.beside, { left: wide + G.m2 }]}>
        <Align key={exerciseId} x={G.m6} style={s.caption}>{children}</Align>
        {action}
      </View>
    </View>
  );
}

/** A real circle, big enough to hit without looking. A soft halo breathes behind the red one. */
function BigRound({ label, spoken, hint, onPress, tone = 'red' }: { label: string; spoken: string; hint?: string; onPress: () => void; tone?: 'red' | 'ink' }) {
  const { compact, fontScale } = useStage();
  const size = Math.round((compact ? T.startCompact : T.start) * Math.min(T.startGrow, Math.max(1, fontScale * T.haloLarge)));
  const words = label.includes('\n');
  return (
    <View style={{ width: size, height: size }}>
      {tone === 'red' ? <Dot size={Math.round(size * T.haloLarge)} color={C.redPale} breathe style={{ position: 'absolute', left: size * (1 - T.haloLarge) / 2, top: size * (1 - T.haloLarge) / 2 }} /> : null}
      <Tap testID="t06-today-main" accessibilityLabel={spoken} accessibilityHint={hint} onPress={onPress} style={[s.round, { width: size, height: size, backgroundColor: tone === 'red' ? C.red : C.ink }]}>
        <Txt as={words ? 'strong' : 'heading'} color={C.white} center>{label}</Txt>
      </Tap>
    </View>
  );
}

/* ---------------- the group and what comes next ---------------- */

/** Twenty places in a field. The next one is yours: a small red dot until your workout fills it. */
function Group({ done, mine }: { done: number; mine: boolean }) {
  const { width, compact } = useStage();
  const [ref, seen] = useSeen();
  const yours = mine ? done - 1 : done;
  const { columns, size } = T.group;
  const gap = Math.floor((width - G.gutter * 2 - columns * size) / (columns - 1));
  const left = GROUP.goal - done;
  return (
    <View ref={ref} style={[s.group, compact && s.groupCompact]}>
      <Txt as="heading" accessibilityRole="header">{GROUP.name}</Txt>
      <View accessible accessibilityRole="image" accessibilityLabel={`${done} of ${GROUP.goal} ${GROUP.line}`} style={s.field}>
        <DotField columns={columns} rows={GROUP.goal / columns} size={size} gap={gap} origin={[yours % columns, Math.floor(yours / columns)]} cell={(column, row) => {
          const at = row * columns + column;
          if (at === yours) return { scale: seen && mine ? 1 : T.group.small, color: C.red };
          return at < done ? { scale: seen ? 1 : T.group.small, color: C.ink } : { scale: T.group.dent, color: C.planned };
        }} />
      </View>
      <Txt color={C.quiet}><Txt as="strong">{done} of {GROUP.goal}</Txt> {GROUP.line}. {mine ? `The red one is yours. ${left > 0 ? `${left} to go.` : 'You all made it.'}` : `The red one is waiting for you.`}</Txt>
    </View>
  );
}

function ComingUp({ act, stacked }: { act: ScreenProps['act']; stacked: boolean }) {
  const [ref, seen] = useSeen();
  const next = UPCOMING[0];
  const day = WEEK.find((item) => item.long.startsWith(next.when));
  return (
    <View ref={ref} style={s.next}>
      <Tap accessibilityLabel={`${next.when}: ${next.workout.title}, ${next.workout.minutes} minutes. See it in your plan`} onPress={() => { act({ type: 'go', to: 'plan' }); if (day) act({ type: 'day', id: day.id }); }} style={[s.nextRow, stacked && s.stack]}>
        <Score key={seen ? 'in' : 'out'} moves={next.workout.moves} size="small" enter={seen} />
        <View style={s.fill}>
          <Txt as="small" color={C.quiet}>{next.when}</Txt>
          <Txt as="lead">{next.workout.title}</Txt>
          <Txt as="small" color={C.quiet}>{next.workout.minutes} minutes</Txt>
        </View>
      </Tap>
    </View>
  );
}

function Snack() {
  const large = useRoomy();
  return (
    <View style={[s.snack, large && s.stack]}>
      <View style={s.fill}>
        <Txt as="heading" accessibilityRole="header">A snack for later</Txt>
        <Txt color={C.quiet}>Ten slow squats while the kettle boils. Two minutes, no kit, and it counts.</Txt>
      </View>
      {large ? null : <Mover exerciseId="bodyweight-squat" width={T.snack.width} height={T.snack.height} />}
    </View>
  );
}

const s = StyleSheet.create({
  page: { paddingTop: G.m1, paddingBottom: G.m10 },
  fill: { flex: 1 },
  note: { flexDirection: 'row', alignItems: 'center', gap: G.m3, minHeight: T.note, paddingHorizontal: G.gutter, marginTop: G.m1 },
  noteText: { flexShrink: 1 },
  link: { minHeight: G.m12, minWidth: G.m12, justifyContent: 'center' },
  title: { paddingHorizontal: G.gutter, marginTop: G.m2, gap: G.m1 },
  score: { marginLeft: G.gutter, marginTop: G.m4 },
  floor: { position: 'absolute', left: 0 },
  figure: { position: 'absolute', left: 0, top: 0, transformOrigin: '50% 95%' },
  beside: { position: 'absolute', right: G.gutter, top: 0, bottom: 0, alignItems: 'flex-end', justifyContent: 'space-between' },
  caption: { alignSelf: 'stretch', paddingTop: T.captionLift },
  largeScene: { paddingHorizontal: G.gutter, marginTop: G.m4, gap: G.m2 },
  largeRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  round: { borderRadius: R.full, alignItems: 'center', justifyContent: 'center' },
  group: { paddingHorizontal: G.gutter, marginTop: G.m5, gap: G.m3 },
  groupCompact: { marginTop: G.m3 },
  field: { paddingVertical: G.m1 },
  next: { marginTop: G.m16, paddingHorizontal: G.gutter },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: G.m5 },
  stack: { flexDirection: 'column', alignItems: 'flex-start' },
  snack: { flexDirection: 'row', alignItems: 'flex-end', gap: G.m4, marginTop: G.m16, paddingLeft: G.gutter, paddingRight: G.m2 },
});
