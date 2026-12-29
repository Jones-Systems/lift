import React, { useEffect, useId, useRef, useState } from 'react';
import { Image, PanResponder, Pressable, ScrollView, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { haptic } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { clockText } from '../dates';
import type { Journey, Rest, Training } from '../model';
import type { Draft, Move } from '../port';
import { count } from '../progress/records';
import { previous } from '../training/progress';
import { setFieldLabels, shownLoad } from '../weight';
import { displayNumber } from '../wheel/model';
import { Icon } from './Icon';
import { Stepper, useGuard, useShort, useSoft } from './Movement';
import { Arrive, Squeeze } from './motion';
import { pictures } from './pictures';
import { color, deep, s, spring } from './tokens';
import { setLine, setsOf } from './Track';
import { Action, pending, T, useLayout } from './ui';
import { beat, glow, sizes, w, words } from './workout.tokens';

/** Breathing in and out, a little longer on the way out. The words and the light share one beat. */
function useBreath(still: boolean) {
  const [inhale, turn] = useState(true);
  const at = useSharedValue(0);
  useEffect(() => {
    if (still) { at.value = withTiming(0.5, { duration: 600 }); return; }
    const duration = inhale ? beat.inhale : beat.exhale;
    at.value = withTiming(inhale ? 1 : 0, { duration, easing: Easing.inOut(Easing.sin) });
    const next = setTimeout(() => turn(value => !value), duration);
    return () => clearTimeout(next);
  }, [at, inhale, still]);
  return { inhale, at };
}

/** One soft light behind the time. It has no edge and no shape of its own. */
export function Glow() {
  const id = 'glow' + useId().replace(/[^a-z0-9]/gi, '');
  return <Svg width={sizes.glow} height={sizes.glow} viewBox="0 0 100 100" accessible={false}>
    <Defs><RadialGradient id={id} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
      <Stop offset={0} stopColor={glow.tint} stopOpacity={glow.core} />
      <Stop offset={0.45} stopColor={glow.tint} stopOpacity={glow.mid} />
      <Stop offset={1} stopColor={glow.tint} stopOpacity={0} />
    </RadialGradient></Defs>
    <Circle cx={50} cy={50} r={50} fill={`url(#${id})`} />
  </Svg>;
}

/** The light behind the time. It widens and narrows with the breath, and holds still in the calm version. */
function BreathLight({ at, top }: { at: SharedValue<number>; top: number }) {
  const quiet = useReduceMotion();
  const wide = useAnimatedStyle(() => ({ opacity: 0.62 + at.value * 0.38,
    transform: [{ scale: sizes.glowFrom + at.value * (sizes.glowTo - sizes.glowFrom) }] }));
  return <Animated.View pointerEvents="none" aria-hidden style={[w.glow, { top }, quiet ? { transform: [{ scale: glow.still }] } : wide]}><Glow /></Animated.View>;
}

/** The time that is left, large and still, between a line about the workout and the breath. */
function Clock({ rest, over, line, inhale }: { rest: Rest; over: number | null; line: string; inhale: boolean }) {
  const quiet = useReduceMotion();
  const short = useShort();
  const { width } = useLayout();
  const ended = over !== null;
  const beatNow = rest.seconds <= 5 && !rest.paused && !ended;
  const knock = useSharedValue(1);
  useEffect(() => {
    if (beatNow && !quiet) knock.value = withSequence(withTiming(1.03, { duration: 90 }), withSpring(1, spring.snap));
  }, [beatNow, knock, quiet, rest.seconds]);
  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: knock.value }] }));
  const [minutes, seconds] = clockText(rest.seconds).split(':');
  const face = short || width < 340 ? words.clockShort : words.clock;
  return <>
    <T kind={short ? 'label' : 'sub'} style={[s.centered, s.soft]} accessibilityLiveRegion={ended ? 'polite' : 'none'}>{line}</T>
    {ended ? <Arrive key="over" from="below"><T kind="giant" style={[w.time, words.clockUnit]}>Set {over}</T></Arrive>
      : <Animated.View style={!quiet && pulse}>
        <T kind="giant" style={[s.tabular, w.time, face]} testID="clock" accessibilityRole="timer" maxFontSizeMultiplier={1.2}>
          {minutes}<T kind="giant" style={[s.colon, w.time, face]}>:</T>{seconds}</T>
      </Animated.View>}
    {!ended && <T kind={short ? 'label' : 'sub'} style={s.centered}>{rest.paused ? 'Paused' : quiet ? 'Slow, easy breaths' : inhale ? 'Breathe in' : 'Breathe out'}</T>}
  </>;
}

/** One plain, true line about where the workout stands. It changes as the rest goes on, and never cheers. */
function standing(j: Journey, run: Training, rest: Rest, up: Up) {
  const { entry, move, seconds, total, paused } = rest;
  const { unit } = j.data.prefs;
  const { sets, routine } = run.session;
  const done = setsOf(run.session, move).length, all = routine.moves.reduce((n, item) => n + item.sets, 0);
  if (paused) return 'Rest is paused';
  if (seconds <= beat.last) return up.move.key === move.key ? `Set ${up.number} is next` : up.move.name + ' is next';
  const left = all - sets.length;
  const place = done >= move.sets ? `${move.name} is done` : move.sets - done === 1 ? 'One more set of this' : `Set ${done} of ${move.sets} is done`;
  const whole = left === 1 ? 'One set left today' : left > 0 ? `${count(left, 'set')} left today` : 'Every set is done';
  const prior = previous(j.data.history, move.id);
  let gain = '';
  if (move.kind === 'weighted' && prior?.kg != null && entry.kg !== null && entry.kg > prior.kg + 0.05) {
    gain = displayNumber(Math.round((shownLoad(entry.kg, unit) - shownLoad(prior.kg, unit)) * 10) / 10) + ' ' + unit + ' more than last time';
  } else if (prior?.reps != null && entry.reps !== null && entry.reps > prior.reps && (prior.kg ?? 0) <= (entry.kg ?? 0)) {
    gain = count(entry.reps - prior.reps, 'more rep') + ' than last time';
  }
  const lines = [gain || place, gain ? place : whole, gain ? whole : 'Have some water if you like'];
  return lines[Math.floor((total - seconds) / beat.line) % lines.length];
}

/** The person at the far end of the movement, where there is a picture of it. */
export function Picture({ move, size = 1 }: { move: Move; size?: number }) {
  const source = move.movement && pictures[move.movement];
  if (!source) return null;
  return <Image accessible={false} source={source} resizeMode="contain" style={[w.picture, size !== 1 && { width: w.picture.width * size, height: w.picture.height * size }]} />;
}

/** The set after this rest: usually the next one in order, or one picked while resting. */
export type Up = { move: Move; number: number; numbers: Draft };
export type Ease = { load?: number; reps?: number };

/** What comes after this rest. The picture opens it; its weight and reps can be changed right here. */
function Next({ j, up, ease, ahead, hold, reason }: {
  j: Journey; up: Up; ease(change: Ease): void; ahead(): void; hold(open: boolean): void; reason?: string;
}) {
  const { move, number, numbers } = up;
  const { unit } = j.data.prefs;
  const { large } = useLayout();
  const soft = useSoft();
  const { weightLabel, repLabel } = setFieldLabels(move.loadLabel);
  const load = numbers.kg === null ? 0 : shownLoad(numbers.kg, unit);
  const source = move.kind.startsWith('source-');
  const tail = `${move.name}, next set`;
  return <View style={w.next}>
    <Squeeze accessibilityRole="button" onPress={ahead} style={w.nextHead}
      accessibilityLabel={`Preview ${move.name} set ${number} of ${move.sets}, ${setLine(numbers, move, unit)}`}
      accessibilityHint="See the exercise while the rest keeps going.">
      <Picture move={move} />
      <View style={s.fill}>
        <T kind="small" style={soft}>Next, set {number} of {move.sets}</T>
        <T kind="label">{move.name}</T>
      </View>
      <Icon name="next" size={18} tint={deep.soft} />
    </Squeeze>
    {!source && <View style={[w.nextFields, large && w.fieldsStack]}>
      <View style={!large && w.half}>{move.kind === 'weighted'
        ? <Stepper compact stacked={large} testID="next-load" kind="load" unit={unit} title={weightLabel} label={`Weight, ${tail}`} value={load} reason={reason} onOpen={hold}
            onChange={value => ease({ load: value, reps: numbers.reps ?? undefined })} />
        : <View style={w.bodyweight}><T kind="label" style={soft}>Bodyweight</T></View>}</View>
      <View style={!large && w.half}><Stepper compact stacked={large} testID="next-reps" kind="reps" unit={unit} title={repLabel} label={`Reps, ${tail}`} value={numbers.reps ?? 1}
        reason={reason} onOpen={hold} onChange={reps => ease({ reps, ...(move.kind === 'weighted' && numbers.kg !== null && { load }) })} /></View>
    </View>}
  </View>;
}

/** Rest takes the whole deep screen: the time, the set just logged with its Undo, and what comes next. */
export function RestView({ j, run, rest, up, over, skip, back, ahead, ease, hold }: {
  j: Journey; run: Training; rest: Rest; up: Up;
  /** Time has run out by itself. The coming set is announced for a moment, and any tap goes on. */
  over: boolean; skip(): void; back(): void; ahead(): void; ease(change: Ease): void; hold(open: boolean): void;
}) {
  const insets = useSafeAreaInsets();
  const { unit } = j.data.prefs;
  const reason = pending(j.data);
  const { move } = up;
  const place = setsOf(run.session, rest.move).findIndex(set => set.id === rest.entry.id) + 1;
  const line = over ? move.name : standing(j, run, rest, up);
  const guard = useGuard(rest.entry.id);
  const go = useRef({ back, ahead });
  go.current = { back, ahead };
  const swipe = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, drag) => Math.abs(drag.dx) > sizes.swipe && Math.abs(drag.dx) > Math.abs(drag.dy) * 2,
    onPanResponderRelease: (_, drag) => {
      if (drag.dx < -sizes.travel) go.current.ahead();
      else if (drag.dx > sizes.travel) go.current.back();
    },
  })).current;
  useEffect(() => { if (over) haptic('success'); }, [over]);
  const { inhale, at } = useBreath(useReduceMotion() || rest.paused || over);
  const short = useShort();
  const [centre, setCentre] = useState(0);
  return <View style={w.rest}>
    {centre > 0 && <BreathLight at={at} top={centre} />}
    <ScrollView testID="tempo-workout" style={s.scroll} contentContainerStyle={w.restBody} showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled">
      <View style={[w.breath, short && w.breathShort]} {...swipe.panHandlers} onLayout={({ nativeEvent: { layout } }) => setCentre(layout.y + layout.height / 2)}>
        <Clock rest={rest} over={over ? up.number : null} line={line} inhale={inhale} />
      </View>
      <View style={w.logged}>
        <Squeeze accessibilityRole="button" accessibilityLabel={`Look back at ${rest.move.name} set ${place}, logged ${setLine(rest.entry, rest.move, unit)}`}
          accessibilityHint="Check or fix it while the rest keeps going." onPress={guard(back)} style={w.loggedText}>
          <View style={w.tick}><Icon name="check" size={18} /></View>
          <View style={s.fill}>
            <T kind="small" style={s.soft}>{rest.move.key === move.key ? `Set ${place} logged` : `${rest.move.name}, set ${place} logged`}</T>
            <T kind="label" accessibilityLiveRegion="polite">{setLine(rest.entry, rest.move, unit)}</T>
          </View>
        </Squeeze>
        {!over && <Action kind="chip" label="Undo" hint="Takes this set back out." onPress={rest.undo} reason={reason} />}
      </View>
      <Next j={j} up={up} ease={ease} ahead={guard(ahead)} hold={hold} reason={reason} />
    </ScrollView>
    <View style={[w.restFoot, { paddingBottom: Math.max(sizes.swipe, insets.bottom) }]}>
      {!over && <Squeeze accessibilityRole="button" accessibilityLabel={rest.paused ? 'Resume rest' : 'Pause rest'}
        onPress={() => { if (!reason) rest.toggle(); }} accessibilityState={{ disabled: !!reason }} aria-disabled={!!reason} style={w.roundKey}>
        <Icon name={rest.paused ? 'play' : 'pause'} tint={deep.ink} /></Squeeze>}
      {over ? <Action label={`Start set ${up.number}`} testID="primary" style={s.expand} onPress={skip} />
        : <Action label="Skip rest" kind="secondary" testID="primary" style={s.expand} onPress={guard(skip)} reason={reason} />}
      {!over && <Squeeze accessibilityRole="button" accessibilityLabel="+15s" accessibilityHint="Rest 15 seconds longer."
        onPress={() => { if (!reason) rest.extend(); }} accessibilityState={{ disabled: !!reason }} aria-disabled={!!reason} style={w.roundKey}>
        <T kind="label">+15 s</T></Squeeze>}
    </View>
  </View>;
}

/** Rest keeps counting here while someone looks around, and this is the way back to it. */
export function RestPill({ rest, onPress }: { rest: Rest | null; onPress(): void }) {
  const label = rest ? `Back to rest, ${clockText(rest.seconds)} left` : 'Rest is over. On to the next set';
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [w.pill, !rest && w.pillDone, pressed && s.pressed]}>
    <Icon name={rest ? 'back' : 'next'} size={18} tint={rest ? deep.ink : color.ink} />
    <T kind="label" style={[s.tabular, !rest && { color: color.ink }]}>{rest ? (rest.paused ? 'Rest paused ' : 'Rest ') + clockText(rest.seconds) : 'Rest is over. Next set'}</T>
  </Pressable>;
}
