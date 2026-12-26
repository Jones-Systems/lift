// Between sets: the flower you just gave petals to keeps opening, one petal at a time, while the figure stretches.
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated';
import { useDemo, useNow, useRoom } from '../t3t4-core/app';
import { clock, doneCount, doneSetsOf, exerciseOf, loadText, repsText, restLeft, sessionWorkout, totalSets, type Session, type State } from '../t3t4-core/model';
import { Bloom, flowerOf } from './flowers';
import { Button, Lay, Paper, pebblePath, Press, RoundButton, Txt } from './kit';
import { Page, useSheet } from './stage';
import { c, gouache, motion, size, sp } from './tokens';
import { FittedFigure, REST_CLIPS } from './WorkoutFigure';
import { Easel, Offcuts, useBigText } from './WorkoutPaper';
import { Steps } from './WorkoutSet';
import { HowTo } from './WorkoutSheets';

const KIND = ['Lovely and steady.', 'That one’s yours.', 'Beautifully done.', 'Look at it open.', 'Strong and unhurried.', 'Another petal painted.', 'That looked good.'] as const;
/** What to say about the set just logged: a finished flower or a halfway bunch is worth its own line. */
function kindWords(state: State, session: Session, finished: boolean): string {
  const done = doneCount(session);
  const all = totalSets(sessionWorkout(state));
  if (all - done === 1) return 'Just one set left!';
  if (finished) return 'In full bloom!';
  if (done === Math.ceil(all / 2)) return 'Halfway to a bouquet.';
  return done === 1 ? 'First petals open!' : KIND[session.beat % KIND.length];
}

export function RestView({ session }: { session: Session }) {
  const { state, act } = useDemo();
  const { width, height, compact } = useRoom();
  const large = useBigText();
  const { open } = useSheet();
  const workout = sessionWorkout(state);
  const [uid, setText] = (session.lastLogged ?? '').split(':');
  const from = Math.max(0, workout.items.findIndex((row) => row.uid === uid));
  const row = workout.items[from];
  const exercise = exerciseOf(row.exerciseId);
  const last = session.lastLogged ? session.done[session.lastLogged] : undefined;
  const sets = doneSetsOf(session, row);
  const flower = flowerOf(row.exerciseId);
  const paint = gouache[flower];
  const rest = REST_CLIPS[session.beat % REST_CLIPS.length];
  const next = workout.items[session.item];
  const nextExercise = exerciseOf(next.exerciseId);
  const nextSet = next.sets[session.set];
  const nextPaint = gouache[flowerOf(next.exerciseId)];
  const ready = <Button label="I’m ready" testID="t3-ready" onPress={() => act({ type: 'rest-end' })} />;
  const undo = () => { act({ type: 'goto', item: from, set: Number(setText) }); act({ type: 'unlog', key: session.lastLogged ?? '' }); };
  const picture = (dim: number) => (
    <>
      <View style={[s.flower, large ? null : { marginLeft: -sp[32] }]}>
        <RestFlower session={session} index={flower} sets={sets} fresh={Number(setText)} size={dim} />
        <Offcuts key={session.beat} x={dim / 2} y={dim / 2} seed={session.beat} colors={[paint.petal, paint.pale, paint.heart, c.scrap]} reach={dim * 0.5} />
      </View>
      <View style={large ? null : [s.stretch, { right: compact ? sp[16] : -sp[6] }]}><FittedFigure clip={rest.clip} width={compact ? 116 : 150} height={dim * 0.8} align="right" /></View>
      <View style={large ? null : s.more}><Button small tone="paper" label="+15 seconds" seed={24} onPress={() => act({ type: 'rest-more', seconds: 15 })} /></View>
    </>
  );
  return (
    <Page id="workout-rest" footer={large ? ready : <Steps session={session}>{ready}</Steps>}>
      <View style={[s.body, large && s.bodyLarge]}>
        {large ? <View style={s.stack}>{picture(250)}</View> : null}
        <Lay turn={-2} from={sp[14]} style={s.head}>
          <View style={s.fill}>
            <Txt role="heading" accessibilityRole="header" accessibilityLiveRegion="polite">{kindWords(state, session, sets.every(Boolean))}</Txt>
            <Txt role={compact ? 'note' : 'aside'} color={c.soft}>{rest.line}</Txt>
          </View>
          {last ? (compact || large ? <RoundButton icon="undo-2" label="Undo the set you just logged" color={c.cream} onPress={undo} /> : <Button small tone="quiet" icon="undo-2" label="Undo" hint={`Takes back ${repsText(exercise, last.reps)}, ${loadText(exercise, last.kg).toLowerCase()}`} onPress={undo} />) : null}
        </Lay>
        {large ? null : <Easel least={176} most={width * 0.84} guess={height - (compact ? 440 : 536)}>{picture}</Easel>}
        {large ? <Steps session={session}><Txt role="strong" center>Up next</Txt></Steps> : null}
        <Lay order={2} turn={2}>
          <Press label={`Next: ${nextExercise.name}, set ${session.set + 1} of ${next.sets.length}. See how to do it`} onPress={() => open(nextExercise.name, <HowTo workoutId={workout.id} index={session.item} />)}>
            <Paper color={nextPaint.pale} seed={session.item + 71} r={30} wander={4} style={s.next}>
              <FittedFigure exercise={nextExercise} state="still" width={sp[72]} height={compact ? sp[48] : sp[64]} mat={nextPaint.petal} />
              <View style={s.fill}>
                {compact ? null : <Txt role="note" color={nextPaint.ink}>{session.item === from ? 'Same again' : 'Next flower'}, set {session.set + 1} of {next.sets.length}</Txt>}
                <Txt role="strong">{compact ? `Next: ${nextExercise.name}` : nextExercise.name}</Txt>
                <Txt role="note">{repsText(nextExercise, nextSet.reps)}, {loadText(nextExercise, nextSet.kg).replace('Bodyweight', 'bodyweight')}</Txt>
              </View>
            </Paper>
          </Press>
        </Lay>
      </View>
    </Page>
  );
}

const PETALS = 12;
const LONG_PETAL = 'M100 96 C82 76 76 38 92 10 C98 2 108 4 112 12 C124 40 118 76 100 96 Z';
/** Twelve outer petals open in turn as the rest goes by; the inner flower is the exercise itself, breathing. */
function RestFlower({ session, index, sets, fresh, size: dim }: { session: Session; index: number; sets: readonly boolean[]; fresh: number; size: number }) {
  const { reduceMotion } = useDemo();
  const large = useBigText();
  const now = useNow(session.pausedAt === null, 250);
  const left = restLeft(session, now);
  const opened = Math.min(PETALS, Math.floor((1 - left / session.restTotal) * PETALS + 0.001));
  const paint = gouache[index];
  // The set just logged starts closed for one beat, so its petals snap open in front of you.
  const [waiting, setWaiting] = useState(!reduceMotion);
  useEffect(() => { if (!waiting) return undefined; const timer = setTimeout(() => setWaiting(false), 90); return () => clearTimeout(timer); }, [waiting]);
  const breath = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return undefined;
    breath.value = withRepeat(withTiming(1, { duration: 3700, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(breath);
  }, [breath, reduceMotion]);
  const breathing = useAnimatedStyle(() => ({ transform: [{ scale: 0.97 + breath.value * 0.05 }, { rotate: `${breath.value * 5 - 2.5}deg` }] }));
  const heart = useMemo(() => pebblePath(100, 100, 6, 0.05, 9), []);
  const middle = Math.max(84, dim * (large ? 0.46 : 0.36));
  return (
    <View style={{ width: dim, height: dim }}>
      <Reanimated.View style={[StyleSheet.absoluteFill, breathing]}>
        {Array.from({ length: PETALS }, (_, i) => <OuterPetal key={i} order={i} open={i < opened} dim={dim} color={i % 2 ? paint.pale : i < opened ? paint.heart : c.cream} edge={paint.petal} />)}
        <View style={[s.inner, { left: dim * 0.17, top: dim * 0.17 }]}><Bloom index={index} sets={sets.map((done, i) => done && !(waiting && i === fresh))} size={dim * 0.66} /></View>
      </Reanimated.View>
      <View style={[s.heart, { left: (dim - middle) / 2, top: (dim - middle) / 2, width: middle, height: middle }]} accessible accessibilityRole="timer" accessibilityLabel={`${left} seconds of rest left`}>
        <Svg width={middle} height={middle} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}><Path d={heart} fill={c.paper} /></Svg>
        <Txt role={dim > 250 ? 'figure' : 'number'}>{clock(left)}</Txt>
        <Txt role="note" color={c.soft} style={s.tuck}>rest</Txt>
      </View>
    </View>
  );
}
function OuterPetal({ order, open, dim, color, edge }: { order: number; open: boolean; dim: number; color: string; edge: string }) {
  const { reduceMotion } = useDemo();
  const k = useSharedValue(open ? 1 : 0);
  useEffect(() => { k.value = reduceMotion ? (open ? 1 : 0) : withSpring(open ? 1 : 0, motion.snip); }, [open, k, reduceMotion]);
  const angle = (order * 360) / PETALS;
  const moved = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle - (1 - k.value) * 16}deg` }, { scale: 0.7 + k.value * 0.3 }] }), [angle]);
  return (
    <Reanimated.View style={[StyleSheet.absoluteFill, moved]}>
      <Svg width={dim} height={dim} viewBox="0 0 200 200"><Path d={LONG_PETAL} fill={color} stroke={edge} strokeWidth={open ? 2.4 : 1} strokeLinejoin="round" /></Svg>
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  body: { flex: 1, marginBottom: -sp[32], gap: sp[8], justifyContent: 'space-between' },
  bodyLarge: { marginBottom: 0, gap: sp[16] },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: sp[12], paddingTop: sp[4] },
  flower: { alignSelf: 'flex-start' },
  inner: { position: 'absolute' },
  heart: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  tuck: { marginTop: -sp[6] },
  stretch: { position: 'absolute', bottom: 0 },
  more: { position: 'absolute', left: -sp[4], bottom: 0 },
  stack: { alignItems: 'center', gap: sp[14] },
  next: { flexDirection: 'row', alignItems: 'center', gap: sp[14], paddingHorizontal: sp[16], paddingVertical: sp[10], minHeight: size.button },
});
