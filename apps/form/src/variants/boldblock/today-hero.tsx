// The top of Today in its three moods: before (the sun is up and the figure warms you up), during (the current
// exercise, its set and the heap so far) and done (the figure celebrates on what you built).
import { StyleSheet, View } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { countSets, clock, exercise, grouped, movesWeight, plural, type Entry } from '../session/catalog';
import { allSpots, elapsedSeconds, isPaused, loggedAt, spotKey, spotLabel, type Session, type Spot, type State } from '../session/model';
import { useStage } from '../session/stage';
import { useNow } from '../session/useSession';
import { Mover } from './figure';
import { paintOn } from './figure.tokens';
import type { ScreenProps } from './index';
import { Drop, Pop, Shove } from './motion';
import { Shape } from './shapes';
import { blockFor, C, M, S } from './tokens';
import { HEAP, ON_SUN, TODAY as T } from './today.tokens';
import { WeekBlobs } from './today-week';
import { BigButton, Txt } from './ui';

export type Mood = 'before' | 'during' | 'done';
export const moodOf = (state: State): Mood => (state.session && state.session.status !== 'complete' ? 'during' : state.doneToday ? 'done' : 'before');

export function Hero({ state, act }: ScreenProps) {
  const mood = moodOf(state);
  const entry = state.entries.find((item) => item.id === state.doneToday) ?? null;
  return (
    <View>
      <View style={h.field}>
        <WeekBlobs state={state} act={act} today={mood === 'during' && state.session
          ? <Running session={state.session} total={countSets(state.plan.moves)} />
          : <Txt as="strong" color={C.white}>{mood === 'done' ? 'All done for today. Enjoy it.' : `Hi Alex. ${state.plan.minutes} minutes today.`}</Txt>} />
        {mood === 'during' ? <During state={state} /> : mood === 'done' && entry ? <Done entry={entry} /> : <Before state={state} />}
      </View>
      <View style={h.button}>
        {mood === 'during' ? <BigButton testID="t05-today-back" label="Back to workout" icon="play" fill={C.sun} color={C.ink} onPress={() => act({ type: 'go', to: 'workout' })} />
          : mood === 'done' && entry ? (
            <BigButton testID="t05-today-history" label="See it in your history" icon="arrow-right" fill={C.ink} color={C.cream}
              onPress={() => { act({ type: 'go', to: 'progress' }); act({ type: 'history', change: { open: true, entry: entry.id } }); }} />
          ) : <BigButton testID="t05-today-start" label="Start workout" hint="Shows what is in it first" icon="play" fill={C.ink} color={C.cream} onPress={() => act({ type: 'go', to: 'workout' })} />}
      </View>
    </View>
  );
}

/** Running time beside a plain word for what is going on. */
function Running({ session, total }: { session: Session; total: number }) {
  const paused = isPaused(session);
  const now = useNow(!paused, 1000);
  const time = clock(elapsedSeconds(session, now));
  return (
    <View accessible accessibilityLabel={`${paused ? 'Workout paused' : 'Workout under way'}, ${session.logged.length} of ${plural(total, 'set')} done, ${time}`} style={h.running}>
      <Txt as="strong" color={C.white} style={h.grow}>{paused ? 'Paused' : `${session.logged.length} of ${plural(total, 'set')} done`}</Txt>
      <Txt as="strong" color={C.sun} tabular>{time}</Txt>
    </View>
  );
}

function Before({ state }: { state: State }) {
  const { compact, large } = useStage();
  const plan = state.plan;
  const first = plan.moves[0];
  const sun = compact ? T.stage.sunCompact : T.stage.sun;
  return (
    <>
      <Title lines={plan.title} />
      <View style={[h.stage, { height: large ? T.stage.large : compact ? T.stage.heightCompact : T.stage.height }]}>
        {large ? null : (
          <>
            <Sunrise size={sun} fill={C.sun} />
            {first ? <Figure exerciseId={first.exercise} mode="play" /> : null}
          </>
        )}
      </View>
    </>
  );
}

function Figure({ exerciseId, mode, onSun = true, fill = C.cobalt }: { exerciseId: string; mode: 'play' | 'cheer'; onSun?: boolean; fill?: string }) {
  const { compact } = useStage();
  return (
    <View style={h.figure}>
      <Mover exerciseId={exerciseId} mode={mode} floor={false} paint={onSun ? ON_SUN : paintOn(fill)}
        width={compact ? T.stage.figureWCompact : T.stage.figureW} height={compact ? T.stage.figureHCompact : T.stage.figureH} label={mode === 'cheer' ? 'The figure throws both arms up' : undefined} />
    </View>
  );
}

/** The big sun coming up from behind the button. */
function Sunrise({ size, fill }: { size: number; fill: string }) {
  const { reduceMotion } = useStage();
  return (
    <Reanimated.View pointerEvents="none" style={[h.sun, { right: T.stage.sunRight, bottom: -size / 2 - T.stage.buttonHalf }, !reduceMotion && {
      animationName: { from: { transform: [{ translateY: size / 2 }] }, to: { transform: [{ translateY: 0 }] } }, animationDuration: M.count, animationTimingFunction: 'ease-out',
    }]}><Shape name="disc" size={size} fill={fill} /></Reanimated.View>
  );
}

function Title({ lines }: { lines: string }) {
  const { large, width } = useStage();
  const narrow = width < 360;
  return (
    <Shove from={-46} style={h.title}>
      <Txt as={large && narrow ? 'title' : 'giant'} color={C.white} accessibilityRole="header">{lines}</Txt>
    </Shove>
  );
}

function During({ state }: { state: State }) {
  const { compact, large } = useStage();
  const session = state.session!;
  const label = spotLabel(state)!;
  const block = blockFor(session.spot.move);
  const fill = block.fill === C.cobalt ? C.cobaltDeep : block.fill;
  const size = compact ? T.during.shapeCompact : T.during.shape;
  return (
    <>
      <Shove from={-46} style={h.title}>
        <Txt as="heading" color={C.white} accessibilityRole="header">{label.exercise}</Txt>
        <Txt as={large ? 'title' : 'giant'} color={C.white}>{session.status === 'resting' ? 'Resting' : label.set}</Txt>
      </Shove>
      <View style={[h.stage, { height: large ? T.stage.large : compact ? T.stage.heightCompact : T.stage.height }]}>
        {large ? null : (
          <>
            <Pop style={[h.sun, { right: T.during.shapeRight, bottom: -T.during.shapeDrop }]}><Shape name={block.shape} size={size} fill={fill} /></Pop>
            <Heap state={state} />
            <Figure exerciseId={state.plan.moves[session.spot.move].exercise} mode="play" onSun={false} fill={block.fill} />
          </>
        )}
      </View>
    </>
  );
}

/** Every set of the workout as a small block, piled up from the button: logged ones have landed, the rest are dents. */
function Heap({ state }: { state: State }) {
  const { compact } = useStage();
  const spots = allSpots(state.plan);
  const isLogged = (spot: Spot) => loggedAt(state.session, spot) !== null;
  const ordered = [...spots.filter(isLogged), ...spots.filter((spot) => !isLogged(spot))];
  const landed = state.session!.logged.length;
  // The widest row is just wide enough for a pile that gets one block narrower with every row.
  let base: number = T.heap.base;
  while ((base * (base + 1)) / 2 < ordered.length) base += 1;
  const size = Math.min(T.heap.block, (compact ? T.heap.widthCompact : T.heap.width) / base);
  const rows: { from: number; spots: Spot[] }[] = [];
  for (let from = 0, room = base; from < ordered.length; from += room, room -= 1) rows.unshift({ from, spots: ordered.slice(from, from + room) });
  return (
    <View style={h.heap} accessible accessibilityRole="image" accessibilityLabel={`Your heap: ${landed} of ${plural(ordered.length, 'set')} landed`}>
      {rows.map((row) => (
        <View key={row.from} style={h.heapRow}>
          {row.spots.map((spot, at) => {
            const block = blockFor(spot.move);
            const order = row.from + at;
            return isLogged(spot)
              ? <Drop key={spotKey(spot)} from={140} tilt={at % 2 ? 9 : -9} delay={order * M.dropStep}><Shape name={block.shape} size={size} fill={block.fill === C.cobalt ? HEAP.arch : block.fill} /></Drop>
              : <Shape key={spotKey(spot)} name={block.shape} size={size} fill={HEAP.empty} />;
          })}
        </View>
      ))}
    </View>
  );
}

function Done({ entry }: { entry: Entry }) {
  const { compact, large } = useStage();
  const kg = movesWeight(entry.moves);
  return (
    <>
      <Title lines={entry.partial ? 'Nice work today' : 'You built it all'} />
      <Txt as="lead" color={C.onCobaltQuiet} style={h.pad}>{plural(entry.minutes, 'minute')}, {plural(countSets(entry.moves), 'set')}{kg > 0 ? `, ${grouped(kg)} kg` : ''}</Txt>
      <View style={[h.stage, { height: large ? T.stage.large : compact ? T.stage.heightCompact : T.stage.height }]}>
        {large ? null : (
          <>
            <Sunrise size={compact ? T.stage.sunCompact : T.stage.sun} fill={C.sun} />
            <Figure exerciseId={exercise(entry.moves[0].exercise).id} mode="cheer" />
          </>
        )}
      </View>
    </>
  );
}

const h = StyleSheet.create({
  field: { backgroundColor: C.cobalt, overflow: 'hidden', paddingBottom: T.stage.buttonHalf },
  grow: { flex: 1 },
  running: { flexDirection: 'row', alignItems: 'center', gap: T.during.clockGap },
  title: { paddingHorizontal: S.gutter, paddingTop: T.title.top, paddingBottom: T.title.bottom },
  pad: { paddingHorizontal: S.gutter },
  stage: { justifyContent: 'flex-end' },
  sun: { position: 'absolute' },
  figure: { position: 'absolute', right: T.stage.figureRight, bottom: -T.stage.sink },
  heap: { position: 'absolute', left: T.heap.left, bottom: 0, alignItems: 'flex-start' },
  heapRow: { flexDirection: 'row' },
  button: { marginTop: -T.stage.buttonHalf, paddingHorizontal: S.gutter },
});
