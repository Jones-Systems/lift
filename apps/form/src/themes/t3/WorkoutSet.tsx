// Doing one set: the movement and its cue stay up, the numbers read like a sentence, and one press logs it.
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { doneCount, exerciseOf, loadText, nextOpen, repsText, sessionWorkout, setKey, stepFrom, totalSets, type Session } from '../t3t4-core/model';
import { flowerOf, PETALS } from './flowers';
import { Button, Icon, Lay, Paper, pebblePath, RoundButton, Txt } from './kit';
import { Page, useSheet } from './stage';
import { c, gouache, motion, size, sp } from './tokens';
import { FittedFigure, lowMovement } from './WorkoutFigure';
import { Easel, Offcuts, useBigText } from './WorkoutPaper';
import { HowTo, SwapFor } from './WorkoutSheets';

/** Back, the main thing, and forward: always in the same place, during a set and during a rest. */
export function Steps({ session, children }: { session: Session; children: ReactNode }) {
  const { state, act } = useDemo();
  const workout = sessionWorkout(state);
  const named = (at: { item: number; set: number }) => `${exerciseOf(workout.items[at.item].exerciseId).name}, set ${at.set + 1}`;
  const back = stepFrom(workout, session, -1);
  const on = stepFrom(workout, session, 1);
  return (
    <View style={s.steps}>
      <RoundButton icon="chevron-left" label={back ? `Back to ${named(back)}` : 'This is the first set'} disabled={!back} seed={13} dim={size.touch + sp[4]} onPress={() => back && act({ type: 'goto', ...back })} />
      <View style={s.fill}>{children}</View>
      <RoundButton icon="chevron-right" label={on ? `On to ${named(on)}` : 'This is the last set'} disabled={!on} seed={14} dim={size.touch + sp[4]} onPress={() => on && act({ type: 'goto', ...on })} />
    </View>
  );
}

export function SetView({ session, onFinish }: { session: Session; onFinish: () => void }) {
  const { state, act } = useDemo();
  const { width, height, compact } = useRoom();
  const large = useBigText();
  const { open } = useSheet();
  const workout = sessionWorkout(state);
  const row = workout.items[session.item];
  const exercise = exerciseOf(row.exerciseId);
  const key = setKey(row, session.set);
  const logged = session.done[key];
  const next = nextOpen(workout, session.done, session);
  const all = doneCount(session) >= totalSets(workout);
  const planned = row.sets[session.set];
  const change = (edit: { reps?: number; kg?: number }) => act({ type: 'edit-set', workoutId: workout.id, uid: row.uid, set: session.set, ...edit });
  const paint = gouache[flowerOf(row.exerciseId)];
  const main = all ? <Button label="Finish your workout" onPress={onFinish} testID="t3-finish-all" />
    : logged ? <Button label="Next set" onPress={() => next && act({ type: 'goto', ...next })} />
      : <Button label={`Log set ${session.set + 1}`} icon={large ? undefined : 'check'} testID="t3-log" onPress={() => act({ type: 'log', now: Date.now() })} />;
  const stage = (tall: number) => (
    <Stage index={session.item} set={session.set} tall={tall} onHow={() => open(exercise.name, <HowTo workoutId={workout.id} index={session.item} />)} onSwap={() => open('Something else?', <SwapFor workoutId={workout.id} index={session.item} />)} />
  );
  return (
    <Page id="workout-set" footer={large || all ? main : <Steps session={session}>{main}</Steps>}>
      <View style={[s.body, large && s.bodyLarge]}>
        {large ? <Steps session={session}><Txt role="strong" center>Set {session.set + 1} of {row.sets.length}</Txt></Steps> : null}
        {large ? <Lay key={row.uid} turn={2.4}>{stage(0)}</Lay> : (
          <Easel least={sp[72] * 3} most={sp[72] * 6} guess={height - (compact ? 376 : 440)}>{(tall) => <Lay key={row.uid} turn={2.4} from={sp[20]}>{stage(tall)}</Lay>}</Easel>
        )}
        {all ? <Offcuts x={width / 2} y={height * 0.3} seed={session.beat} colors={[paint.petal, paint.heart, c.butter, c.blue, c.leaf]} reach={190} count={22} /> : null}
        {logged ? (
          <View style={s.logged}>
            <Icon name="circle-check" size={sp[28]} color={paint.ink} />
            <View style={s.fill}>
              {all ? <Txt role="heading" accessibilityLiveRegion="polite">All in bloom!</Txt> : null}
              <Txt role={all ? 'note' : 'strong'} color={all ? c.soft : c.ink}>{repsText(exercise, logged.reps)}, {exercise.timed ? 'held' : loadText(exercise, logged.kg).replace('Bodyweight', 'bodyweight')}</Txt>
            </View>
            <Button small tone="quiet" label="Change it" hint="Takes this set back so you can log it again" onPress={() => act({ type: 'unlog', key })} />
          </View>
        ) : (
          <View style={[s.sentence, large && s.sentenceLarge]}>
            <Dial value={planned.reps} step={exercise.timed ? 5 : 1} least={1} unit={exercise.timed ? 'seconds' : 'reps'} ink={paint.ink} pale={paint.pale} small={compact} onChange={(reps) => change({ reps })} />
            {large ? null : <Txt role="aside" color={c.soft} style={[s.at, { marginHorizontal: compact ? sp[6] : sp[12] }]}>{planned.kg > 0 || exercise.kg > 0 ? 'at' : ''}</Txt>}
            {planned.kg > 0 || exercise.kg > 0 ? <Dial value={planned.kg} step={1} least={1} unit={exercise.each ? 'kg each' : 'kg'} ink={paint.ink} pale={paint.pale} small={compact} onChange={(kg) => change({ kg })} />
              : <Txt role="aside" color={paint.ink} style={s.body1}>Bodyweight</Txt>}
          </View>
        )}
      </View>
    </Page>
  );
}

/** The studio wall: one big painted offcut, the exercise's own flower behind, the figure moving on its mat. */
function Stage({ index, set, tall, onHow, onSwap }: { index: number; set: number; tall: number; onHow: () => void; onSwap: () => void }) {
  const { state } = useDemo();
  const { width, compact } = useRoom();
  const large = useBigText();
  const row = sessionWorkout(state).items[index];
  const exercise = exerciseOf(row.exerciseId);
  const flower = flowerOf(row.exerciseId);
  const paint = gouache[flower];
  const low = lowMovement(exercise);
  const words = low || large ? width - size.gutter * 2 : width * 0.5;
  const art = large ? { w: width - size.gutter * 2, h: compact ? 130 : 190 } : low ? (compact ? { w: width - 144, h: tall * 0.5 } : { w: width - sp[56], h: tall * 0.48 }) : { w: width * 0.46, h: tall - sp[10] };
  return (
    <View style={large ? s.stageStack : { height: tall }}>
      <View pointerEvents="none" style={[s.wall, { left: -size.gutter - sp[16], width: width + sp[32] }]}>
        <Svg width={width + sp[32]} height="100%" viewBox="0 0 100 100" preserveAspectRatio="none"><Path d={pebblePath(100, 100, index + 5, 0.05, 9)} fill={paint.pale} /></Svg>
      </View>
      <View pointerEvents="none" aria-hidden style={[s.ghost, low ? { left: width * 0.12 } : { right: -sp[64] }]}><Cutout index={flower} petals={row.sets.length * 2} size={large ? width : tall * 0.86} /></View>
      <View style={[s.words, { width: words }]}>
        {large ? null : <Paper color={paint.ink} seed={set + 51} r={16} wander={2} lift={false} style={s.tag}><Txt role="strong" color={c.onDark}>Set {set + 1} of {row.sets.length}</Txt></Paper>}
        <Txt role="title" accessibilityRole="header">{exercise.name}</Txt>
        {large ? null : <Txt role="aside" style={s.cue}>{exercise.cue}</Txt>}
      </View>
      <View style={large ? s.artStack : [s.art, low ? (compact ? s.artLowCompact : s.artLow) : null]}><FittedFigure exercise={exercise} width={art.w} height={art.h} mat={paint.petal} most={2.3} /></View>
      {large ? <Txt role="aside">{exercise.cue}</Txt> : null}
      <View style={large ? s.tagsStack : low && compact ? s.tagsSide : s.tags}>
        <Button small tone="paper" label="How to" seed={31} hint="Shows the steps" onPress={onHow} />
        <Button small tone="paper" label="Swap" seed={32} hint="Choose a different exercise" onPress={onSwap} />
      </View>
    </View>
  );
}

/** The exercise's own flower, cut large from plain paper to stand behind the figure. */
function Cutout({ index, petals, size: dim }: { index: number; petals: number; size: number }) {
  return (
    <Svg width={dim} height={dim} viewBox="0 0 100 100">
      {Array.from({ length: petals }, (_, i) => <Path key={i} d={PETALS[index]} fill={c.paper} opacity={0.62} transform={`rotate(${(i * 360) / petals + 12} 50 50)`} />)}
    </Svg>
  );
}

/** One number you can nudge: big, painted, with the word it belongs to underneath. */
function Dial({ value, step, least, unit, ink, pale, small, onChange }: { value: number; step: number; least: number; unit: string; ink: string; pale: string; small: boolean; onChange: (value: number) => void }) {
  const { reduceMotion } = useDemo();
  const hop = useSharedValue(0);
  const was = useRef(value);
  useEffect(() => {
    if (was.current === value) return;
    const up = value > was.current ? -1 : 1;
    was.current = value;
    if (!reduceMotion) hop.value = withSequence(withTiming(up, { duration: 60 }), withSpring(0, motion.snip));
  }, [value, hop, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: hop.value * 8 }, { rotate: `${hop.value * 5}deg` }] }));
  const word = unit.split(' ')[0];
  return (
    <View style={s.dial} accessibilityLabel={`${value} ${unit}`}>
      <RoundButton icon="minus" label={`Less: ${value - step < least ? least : value - step} ${word}`} color={pale} ink={ink} seed={17} disabled={value <= least} onPress={() => onChange(Math.max(least, value - step))} />
      <View style={s.value}>
        <Reanimated.View style={moved}><Txt role={String(value).length > 2 ? 'number' : small ? 'hero' : 'figure'} color={ink} center>{value}</Txt></Reanimated.View>
        <Txt role="note" color={c.soft} center style={s.unit}>{unit}</Txt>
      </View>
      <RoundButton icon="plus" label={`More: ${value + step} ${word}`} color={pale} ink={ink} seed={18} onPress={() => onChange(value + step)} />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  steps: { flexDirection: 'row', alignItems: 'center', gap: sp[10], paddingTop: sp[6] },
  body: { flex: 1, marginBottom: -sp[32], justifyContent: 'space-between', gap: sp[8] },
  bodyLarge: { marginBottom: 0, gap: sp[16] },
  stageStack: { paddingBottom: sp[16], gap: sp[8] },
  wall: { position: 'absolute', top: 0, bottom: 0 },
  ghost: { position: 'absolute', top: sp[10] },
  words: { paddingTop: sp[10], gap: sp[2] },
  tag: { alignSelf: 'flex-start', marginLeft: -sp[6], marginBottom: sp[4], paddingHorizontal: sp[14], paddingVertical: sp[4] },
  cue: { marginTop: sp[4] },
  art: { position: 'absolute', right: -sp[8], bottom: sp[4] },
  artLow: { right: 0, left: sp[8], bottom: sp[56] },
  artLowCompact: { right: 'auto', left: -sp[8], bottom: sp[4] },
  artStack: { alignItems: 'center' },
  tags: { position: 'absolute', left: -sp[4], bottom: sp[2], flexDirection: 'row', gap: sp[6] },
  tagsSide: { position: 'absolute', right: -sp[8], bottom: sp[2], alignItems: 'flex-end', gap: sp[6] },
  tagsStack: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8] },
  sentence: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 0 },
  sentenceLarge: { flexDirection: 'column', alignItems: 'stretch', gap: sp[16], paddingHorizontal: sp[32] },
  at: { marginTop: -sp[16] },
  body1: { flex: 1, textAlign: 'center' },
  logged: { flexDirection: 'row', alignItems: 'center', gap: sp[10], minHeight: sp[72] },
  dial: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  value: { flex: 1, alignItems: 'center' },
  unit: { marginTop: -sp[6] },
});
