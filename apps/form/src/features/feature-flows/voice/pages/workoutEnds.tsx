// Either end of the workout. Before: what is in it, with the person showing whichever exercise is tapped, and nothing
// starts by itself. After: what was done, exercise by exercise, every set filling in its turn, and the total.
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { haptic, timingConfig } from '../../../shared/motion';
import { AnimatedNumber } from '../../../shared/motionPrimitives';
import { useReduceMotion } from '../../../shared/motionProvider';
import { useFlowEnv, useTextPoints } from '../../kit';
import { Person } from '../body/Person';
import { PersonStill } from '../body/PersonStill';
import { Target, useStage, type PageProps } from '../contract';
import { currentSet, MOVES, setTotals, targets, type AppState, type Block } from '../model';
import { flow, lettering } from '../tokens';
import { Arrive, Turn } from '../turn';
import { ChangeLine, Glyph, heading, hidden, Pill, Say, stateOf, useGround } from '../ui';
import { unlogSet } from './workoutActive';
import { carryOn, useRun, workedMinutes } from './workoutRest';
import { Clip, StageLight } from './workoutStage';
import { blockWords, thousands } from './workoutWords';
import { workout as w } from './workout.tokens';

/* ---------------- ready ---------------- */

/** The other day this workout was moved to before it was started, or nothing when it is still on today. */
export const movedTo = (app: AppState) => (app.week.find((day) => day.today)?.item ? undefined : app.week.find((day) => !day.today && day.item?.id === TODAYS));
const TODAYS = 'w-wed';
/** Starts the workout. One that was moved comes back to today first, and the day it had been moved to is free again. */
export const startToday = (app: AppState): AppState => {
  const from = movedTo(app);
  const week = !from ? app.week : app.week.map((day) => (day.today ? { ...day, item: from.item } : day === from ? { ...day, item: null } : day));
  return { ...app, week, workout: { ...app.workout, status: 'active' } };
};

export function ReadyWorkout({ app }: PageProps) {
  const { width, gutter, height: tall, compact, large } = useFlowEnv();
  const r = w.ready;
  const { blocks, title, minutes } = app.workout;
  const [chosen, setChosen] = useState(blocks[0]?.id);
  const block = blocks.find((item) => item.id === chosen) ?? blocks[0];
  const move = MOVES[block?.move ?? 'dumbbell-squat'];
  const high = tall < w.shortBelow ? r.heroShort : r.hero;
  const short = compact || tall < w.shortBelow;
  const moved = movedTo(app);
  return (
    <View testID="voice-ready-workout" style={s.gap}>
      <View style={[s.hero, large && s.heroStacked, { minHeight: high, marginHorizontal: -gutter, paddingHorizontal: gutter }]}>
        {/* Large words take the whole width, and the person stands under them. */}
        <Clip off={large} style={large ? s.heroUnder : null}>
          <View style={large ? { height: w.stage.heightLarge } : [s.heroPerson, { width: width * w.stage.person }]}>
            <StageLight breathing={false} />
            <Person move={move.id} mode="play" label={`A person doing ${move.plural}. Drag to turn them.`} />
          </View>
        </Clip>
        <View style={[s.heroWords, large ? null : { width: `${r.heroWords * 100}%` }]}>
          <Say role="bodyStrong" tone="soft">{`${moved ? moved.long : 'Today'}, ${minutes}\u00a0minutes`}</Say>
          <Say role={short ? 'exerciseTitle' : 'pageTitle'} {...heading(1)}>{title}</Say>
          {short || large ? null : <Turn face={move.id}><Say>{move.cue}</Say></Turn>}
        </View>
      </View>
      <View>
        {blocks.map((item, index) => {
          const on = item.id === block?.id;
          return (
            <Arrive key={item.id} index={index}>
              <Target id={targets.block(item.id)}><Turn face={`${item.move}|${blockWords(item)}`}><Row block={item} on={on} onPress={() => setChosen(item.id)} /></Turn></Target>
            </Arrive>
          );
        })}
      </View>
      <ChangeLine about={() => true} />
    </View>
  );
}

function Row({ block, on, onPress }: { block: Block; on: boolean; onPress: () => void }) {
  const r = w.ready;
  const ground = useGround();
  const move = MOVES[block.move];
  return (
    <Pressable testID={`voice-ready-${block.id}`} accessibilityRole="button" accessibilityLabel={`${move.name}, ${blockWords(block)}`} accessibilityHint="Shows how to do it" {...stateOf({ pressed: on })}
      onPress={() => { haptic('selection'); onPress(); }} style={({ pressed }) => [s.row, on && { backgroundColor: ground.raised }, pressed && s.pressed]}>
      <PersonStill move={block.move} size={r.still} />
      <View style={s.fill}>
        <Say role="bodyStrong">{move.name}</Say>
        <Say role="meta" tone="soft">{blockWords(block)}</Say>
      </View>
      {on ? <Glyph name="play" size="inline" tone="soft" /> : null}
    </Pressable>
  );
}

/* ---------------- finished ---------------- */

type Line = Readonly<{ id: string; name: string; value: number; words: string; sets: readonly boolean[]; before: number }>;

/** What was done in each exercise: weight lifted, or reps where there is no weight. */
function linesOf(app: AppState): { lines: readonly Line[]; kg: number; reps: number } {
  const rows = app.workout.blocks.map((block) => {
    const done = block.sets.filter((set) => set.done);
    const kg = done.reduce((sum, set) => sum + set.reps * (set.kg ?? 0), 0);
    const reps = done.reduce((sum, set) => sum + set.reps, 0);
    return { id: block.id, name: MOVES[block.move].name, kg, reps, sets: block.sets.map((set) => set.done) };
  });
  return {
    kg: rows.reduce((sum, row) => sum + row.kg, 0), reps: rows.reduce((sum, row) => sum + row.reps, 0),
    lines: rows.map((row, index) => ({ id: row.id, name: row.name, value: row.kg || row.reps, words: !row.reps ? '' : row.kg ? 'kg' : 'reps', sets: row.sets, before: rows.slice(0, index).reduce((sum, one) => sum + one.sets.length, 0) })),
  };
}

/** One set of the line. It fills from its left end; `turn` runs from 0 for the first set to 1 for the last. */
function Part({ done, turn }: { done: boolean; turn: number }) {
  const reduce = useReduceMotion();
  const f = w.finish;
  const [wide, setWide] = useState(0);
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { p.value = reduce ? 1 : withDelay(f.after + turn * f.spread, withTiming(1, timingConfig(f.grow, false))); }, [turn, reduce, p, f]);
  // Not drawn before its length is known, or it would show full for a moment.
  const grown = useAnimatedStyle(() => ({ opacity: wide ? 1 : 0, transform: [{ translateX: -wide * (1 - p.value) }] }));
  return <View style={s.part} onLayout={(event) => setWide(event.nativeEvent.layout.width)}>{done ? <Animated.View style={[s.partFill, grown]} /> : null}</View>;
}

/** An exercise and its sets. The fill runs along the whole workout like one wave, and is over in under a second. */
function DoneLine({ line, total }: { line: Line; total: number }) {
  return (
    <View accessible accessibilityLabel={line.words ? `${line.name}, ${line.value} ${line.words}` : `${line.name}, not today`} style={s.line}>
      <View style={s.lineWords}>
        <Say role="bodyStrong" tone={line.words ? 'ink' : 'soft'} style={s.fill}>{line.name}</Say>
        {!line.words ? <Say tone="soft">Not today</Say> : <Say role="bodyStrong">{`${thousands(line.value)} ${line.words}`}</Say>}
      </View>
      <View style={s.parts}>{line.sets.map((done, index) => <Part key={index} done={done} turn={(line.before + index) / Math.max(1, total - 1)} />)}</View>
    </View>
  );
}

let counted: readonly Block[] | null = null;
const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

export function FinishedWorkout({ app, update }: PageProps) {
  const run = useRun();
  const ground = useGround();
  const { changed, undo } = useStage();
  const { width, gutter, height: tall, compact, large } = useFlowEnv();
  const f = w.finish;
  const { done } = setTotals(app);
  const early = currentSet(app) !== null;
  const { lines, kg, reps } = linesOf(app);
  const minutes = workedMinutes();
  const points = useTextPoints('stat');
  // The total counts up once for each finished workout; coming back shows it as it is.
  const [seenBefore] = useState(() => counted === app.workout.blocks);
  useEffect(() => { counted = app.workout.blocks; }, [app.workout.blocks]);
  useEffect(() => {
    haptic(early ? 'light' : 'success');
    // Once, on arriving here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const upcoming = app.week.slice(app.week.findIndex((day) => day.today) + 1).find((day) => day.item);
  const title = !early ? 'Every set done' : done ? 'Saved for today' : 'Nothing to save yet';
  const sets = `${words[done] ?? done} ${done === 1 ? 'set' : 'sets'} in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
  const line = done ? sets : 'Your workout will be here when you want it.';
  const { lastLogged } = run;
  const short = compact || tall < w.shortBelow;
  return (
    <View testID="voice-finished" style={s.gap}>
      <Target id={targets.finish}>
        <View style={[s.hero, { minHeight: short ? f.stageShort : f.stage, marginHorizontal: -gutter, paddingHorizontal: gutter }]}>
          {large ? null : (
            <Clip>
              <View style={[s.heroPerson, { width: width * f.person }]}>
                <StageLight breathing />
                <Person move="calf-raise" mode="rest" label="A person standing at ease" />
              </View>
            </Clip>
          )}
          <View style={[s.heroWords, large ? null : { width: `${w.ready.heroWords * 100}%` }]}>
            <Say role={short ? 'sectionTitle' : 'exerciseTitle'} {...heading(1)}>{title}</Say>
            <Say>{line}</Say>
            {done ? (
              <View accessible accessibilityLabel={kg ? `${kg} kilos lifted` : `${reps} reps`}>
                <AnimatedNumber value={kg || reps} from={seenBefore ? undefined : 0} durationMs={f.count} role="stat" format={thousands} style={[points, lettering.display, s.total, { color: ground.ink }]} />
                <Say tone="soft">{kg ? 'kg lifted' : 'reps'}</Say>
              </View>
            ) : null}
          </View>
        </View>
      </Target>
      {done ? <View style={s.linesAll}>{lines.map((item) => <DoneLine key={item.id} line={item} total={lines.reduce((sum, one) => sum + one.sets.length, 0)} />)}</View> : null}
      <View style={s.after}>
        {upcoming?.item ? <Say role="body" tone="soft" style={s.fill}>{`Next: ${upcoming.item.title}, ${upcoming.long}`}</Say> : null}
        {early || lastLogged ? (
          <Pill testID="voice-finish-back" label={early ? 'Go back to it' : 'Undo last set'} full={early ? 'Go back to my workout' : 'Undo that last set'} icon="undo-2"
            onPress={() => {
              // When the coach wrapped it up, its own undo also clears its note.
              if (early && changed) undo();
              else update((now) => (early || !lastLogged ? { ...now, workout: { ...now.workout, status: 'active' } } : unlogSet(now, lastLogged)));
              carryOn();
            }} />
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  gap: { gap: w.gap.page },
  hero: { justifyContent: 'center' },
  heroStacked: { flexDirection: 'column-reverse', gap: w.gap.tight },
  heroUnder: { alignSelf: 'stretch' },
  heroPerson: { position: 'absolute', top: 0, bottom: 0, right: 0 },
  total: { fontVariant: ['proportional-nums'] },
  heroWords: { gap: w.gap.tight },
  row: { flexDirection: 'row', alignItems: 'center', gap: w.ready.gap, minHeight: w.ready.row, paddingVertical: w.gap.tight, borderRadius: w.ready.radius, borderCurve: 'continuous', paddingHorizontal: w.ready.padX, marginHorizontal: -w.ready.padX, paddingRight: w.gap.page },
  pressed: { opacity: flow.opacity.pressed },
  fill: { flex: 1 },
  linesAll: { gap: w.gap.page },
  line: { gap: w.gap.tight },
  lineWords: { flexDirection: 'row', alignItems: 'baseline', gap: w.gap.page },
  parts: { flexDirection: 'row', gap: w.gap.hair },
  part: { flex: 1, height: w.finish.bar, borderRadius: w.capsule, overflow: 'hidden', backgroundColor: w.color.track },
  partFill: { ...StyleSheet.absoluteFill, borderRadius: w.capsule, backgroundColor: w.color.bar },
  after: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: w.gap.page },
});
