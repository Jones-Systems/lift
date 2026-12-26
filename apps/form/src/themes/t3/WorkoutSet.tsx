// Doing one set: the movement and its cue stay up, the numbers read like a sentence, and one press logs it.
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { doneCount, exerciseOf, loadText, nextOpen, repsText, sessionWorkout, setKey, stepFrom, totalSets, type Session } from '../t3t4-core/model';
import { Bloom } from './flowers';
import { Button, Icon, Lay, pebblePath, Press, RoundButton, Txt } from './kit';
import { Page, useSheet } from './stage';
import { c, gouache, motion, size, sp } from './tokens';
import { FittedFigure, lowMovement } from './WorkoutFigure';
import { HowTo, SwapFor } from './WorkoutSheets';

/** Back, the main action, and forward: always in the same place, during a set and during a rest. */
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
  const { compact, large } = useRoom();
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
  const paint = gouache[session.item % gouache.length];
  const main = all ? <Button label="Finish your bouquet" onPress={onFinish} testID="t3-finish-all" />
    : logged ? <Button label="Next set" onPress={() => next && act({ type: 'goto', ...next })} />
      : <Button label={`Log set ${session.set + 1}`} icon="check" testID="t3-log" onPress={() => act({ type: 'log', now: Date.now() })} />;
  return (
    <Page id="workout-set" footer={<Steps session={session}>{main}</Steps>}>
      <View style={[s.body, large && s.bodyLarge]}>
        <Lay key={row.uid} turn={2.4} from={sp[20]} style={[s.stage, large && s.stageLarge]}>
          <Stage index={session.item} set={session.set} onHow={() => open(exercise.name, <HowTo workoutId={workout.id} index={session.item} />)} onSwap={() => open('Something else?', <SwapFor workoutId={workout.id} index={session.item} />)} />
        </Lay>
        {logged ? (
          <View style={s.logged}>
            <Icon name="circle-check" size={sp[28]} color={paint.ink} />
            <Txt role="strong" style={s.shrink}>{repsText(exercise, logged.reps)}, {exercise.timed ? 'held' : loadText(exercise, logged.kg).toLowerCase()}</Txt>
            <Button small tone="quiet" label="Change it" hint="Takes this set back so you can log it again" onPress={() => act({ type: 'unlog', key })} />
          </View>
        ) : (
          <View style={[s.sentence, large && s.sentenceLarge]}>
            <Dial value={planned.reps} step={exercise.timed ? 5 : 1} least={1} unit={exercise.timed ? 'seconds' : 'reps'} ink={paint.ink} pale={paint.pale} small={compact} onChange={(reps) => change({ reps })} />
            {planned.kg > 0 || exercise.kg > 0 ? <Dial value={planned.kg} step={1} least={1} unit={exercise.each ? 'kg each' : 'kg'} ink={paint.ink} pale={paint.pale} small={compact} onChange={(kg) => change({ kg })} />
              : <Txt role="aside" color={paint.ink} style={s.body1}>Bodyweight</Txt>}
          </View>
        )}
      </View>
    </Page>
  );
}

/** The studio wall: one big painted offcut, the exercise's own flower behind, the figure moving on its mat. */
function Stage({ index, set, onHow, onSwap }: { index: number; set: number; onHow: () => void; onSwap: () => void }) {
  const { state } = useDemo();
  const { width, height, compact, large } = useRoom();
  const row = sessionWorkout(state).items[index];
  const exercise = exerciseOf(row.exerciseId);
  const paint = gouache[index % gouache.length];
  const low = lowMovement(exercise);
  const tall = Math.max(sp[72] * 3, Math.min(sp[72] * 5.2, height - (compact ? 402 : 482)));
  const words = low || large ? width - size.gutter * 2 : width * 0.5;
  const art = large ? { w: width - size.gutter * 2, h: 210 } : low ? { w: width - sp[56], h: tall * 0.46 } : { w: width * 0.46, h: tall - sp[10] };
  return (
    <View style={large ? s.stageStack : { height: tall }}>
      <View pointerEvents="none" style={[s.wall, { left: -size.gutter - sp[16], width: width + sp[32] }]}>
        <Svg width={width + sp[32]} height="100%" viewBox="0 0 100 100" preserveAspectRatio="none"><Path d={pebblePath(100, 100, index + 5, 0.05, 9)} fill={paint.pale} /></Svg>
      </View>
      <View pointerEvents="none" aria-hidden style={[s.ghost, low ? { left: width * 0.16 } : { right: -sp[56] }]}><Bloom index={index} sets={row.sets.map(() => false)} size={tall * 0.78} /></View>
      <View style={[s.words, { width: words }]}>
        <Txt role="noteStrong" color={paint.ink}>Set {set + 1} of {row.sets.length}</Txt>
        <Txt role="title" accessibilityRole="header">{exercise.name}</Txt>
        <Txt role="aside" style={s.cue}>{exercise.cue}</Txt>
      </View>
      <View style={large ? s.artStack : [s.art, low ? s.artLow : null]}><FittedFigure exercise={exercise} width={art.w} height={art.h} mat={paint.petal} most={2.3} /></View>
      <View style={large ? s.tagsStack : s.tags}>
        <Button small tone="paper" label="How to" seed={31} hint="Shows the steps" onPress={onHow} />
        <Button small tone="paper" label="Swap" seed={32} hint="Choose a different exercise" onPress={onSwap} />
      </View>
    </View>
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
      <RoundButton icon="minus" label={`Less: ${value - step < least ? least : value - step} ${word}`} color={pale} ink={ink} seed={17} dim={size.touch + sp[2]} disabled={value <= least} onPress={() => onChange(Math.max(least, value - step))} />
      <View style={s.value}>
        <Reanimated.View style={moved}><Txt role={small || String(value).length > 2 ? 'hero' : 'figure'} color={ink} center>{value}</Txt></Reanimated.View>
        <Txt role="note" color={c.soft} center style={s.unit}>{unit}</Txt>
      </View>
      <RoundButton icon="plus" label={`More: ${value + step} ${word}`} color={pale} ink={ink} seed={18} dim={size.touch + sp[2]} onPress={() => onChange(value + step)} />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  steps: { flexDirection: 'row', alignItems: 'center', gap: sp[10], paddingTop: sp[6] },
  body: { flex: 1, marginBottom: -sp[32], justifyContent: 'space-between', gap: sp[8] },
  bodyLarge: { marginBottom: 0, gap: sp[16] },
  stage: { flexGrow: 0 },
  stageLarge: { flexGrow: 0 },
  stageStack: { paddingBottom: sp[16], gap: sp[8] },
  wall: { position: 'absolute', top: 0, bottom: 0 },
  ghost: { position: 'absolute', top: sp[10] },
  words: { paddingTop: sp[14], gap: sp[2] },
  cue: { marginTop: sp[4] },
  art: { position: 'absolute', right: -sp[8], bottom: sp[4] },
  artLow: { right: 0, left: sp[8], bottom: sp[48] },
  artStack: { alignItems: 'center' },
  tags: { position: 'absolute', left: -sp[4], bottom: sp[2], flexDirection: 'row', gap: sp[6] },
  tagsStack: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[8] },
  sentence: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: sp[4] },
  sentenceLarge: { flexDirection: 'column', gap: sp[16] },
  body1: { flex: 1, textAlign: 'center' },
  logged: { flexDirection: 'row', alignItems: 'center', gap: sp[10], minHeight: sp[72] },
  dial: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  value: { flex: 1, alignItems: 'center' },
  unit: { marginTop: -sp[6] },
});
