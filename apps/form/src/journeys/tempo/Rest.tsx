import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, PanResponder, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { kgFromDisplay } from '../../features/training/model';
import { haptic } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { clockText } from '../dates';
import type { Journey, Rest, Training } from '../model';
import type { Draft, Entry, Move } from '../port';
import { portraits } from '../portraits';
import { previous } from '../training/progress';
import { shownLoad } from '../weight';
import { displayNumber } from '../wheel/model';
import { Icon } from './Icon';
import { Fields, FigureStage, Ring, useGuard, useShort } from './Movement';
import { Arrive, Squeeze, useCount } from './motion';
import { color, s, spring } from './tokens';
import { setLine, setsOf } from './Track';
import { Action, Page, pending, T, useLayout } from './ui';
import { beat, field, sizes, w, words } from './workout.tokens';

const Edge = Animated.createAnimatedComponent(Path);
/** The colour itself, with a top edge that bows by however much it is being pulled. */
function Fabric({ tint, bow }: { tint: string; bow: SharedValue<number> }) {
  const edge = useAnimatedProps(() => ({ d: `M0 44V33Q200 ${33 - bow.value * 22} 400 33V44Z` }));
  return <>
    <View style={[w.fieldFill, { backgroundColor: tint }]} />
    <View pointerEvents="none" style={w.edge}>
      <Svg width="100%" height="100%" viewBox="0 0 400 44" preserveAspectRatio="none">
        <Edge animatedProps={edge} d={`M0 44V33Q200 ${33 - 22} 400 33V44Z`} fill={tint} />
      </Svg>
    </View>
  </>;
}

/**
 * A field of colour pulled up from the button that was pressed. Its top edge is elastic: it bows
 * upward, swings back and settles. Everything on it travels with it, so nothing waits to be read.
 */
export function Field({ tint, children, footer }: { tint: string; children: ReactNode; footer: ReactNode }) {
  const quiet = useReduceMotion();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const at = useSharedValue(quiet ? 1 : 0), bow = useSharedValue(quiet ? 1 : 3);
  useEffect(() => {
    if (quiet) { at.value = 1; bow.value = 1; return; }
    at.value = withSpring(1, spring.settle);
    bow.value = withDelay(110, withSequence(withTiming(-1.4, { duration: 130 }), withSpring(1, spring.snap)));
  }, [at, bow, quiet]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - at.value) * height * 0.5 }] }));
  return <Animated.View style={[w.field, !quiet && rise]}>
    <Fabric tint={tint} bow={bow} />
    <ScrollView testID="tempo-workout" style={s.scroll} contentContainerStyle={w.fieldBody} showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
    <View style={[w.fieldFoot, { paddingBottom: Math.max(sizes.swipe, insets.bottom) }]}>{footer}</View>
  </Animated.View>;
}

/** When rest ends the field lets go and drops away. It only decorates: the next set is already usable under it. */
export function Retreat() {
  const { height } = useWindowDimensions();
  const at = useSharedValue(0), bow = useSharedValue(1);
  const [gone, go] = useState(false);
  useEffect(() => {
    at.value = withTiming(1, { duration: beat.retreat, easing: Easing.in(Easing.quad) });
    bow.value = withTiming(3.4, { duration: beat.retreat });
    const end = setTimeout(() => go(true), beat.retreat);
    return () => clearTimeout(end);
  }, [at, bow]);
  const drop = useAnimatedStyle(() => ({ transform: [{ translateY: at.value * height }] }));
  return gone ? null : <Animated.View pointerEvents="none" aria-hidden style={[w.retreat, drop]}><Fabric tint={field.rest} bow={bow} /></Animated.View>;
}

/** Breathing in pulls the band wide, breathing out lets it go. The words and the band share one beat. */
function useBreath(still: boolean) {
  const [inhale, turn] = useState(true);
  const at = useSharedValue(0);
  useEffect(() => {
    if (still) { at.value = withTiming(0, { duration: 400 }); return; }
    const duration = inhale ? beat.inhale : beat.exhale;
    at.value = withTiming(inhale ? 1 : 0, { duration, easing: Easing.inOut(Easing.quad) });
    const next = setTimeout(() => turn(value => !value), duration);
    return () => clearTimeout(next);
  }, [at, inhale, still]);
  return { inhale, at };
}

/** How much rest is left, 1 to 0, moving a quarter second at a time so the band slides rather than jumps. */
function useLeft({ seconds, total, paused }: Rest, quiet: boolean) {
  const [quarter, step] = useState(0);
  useEffect(() => {
    step(0);
    if (paused || quiet) return;
    const tick = setInterval(() => step(n => Math.min(3, n + 1)), beat.quarter);
    return () => clearInterval(tick);
  }, [seconds, paused, quiet]);
  return Math.max(0, (seconds - quarter / 4) / Math.max(1, total));
}

/** The band drains toward its bright front. When time is up it fills again, swings level and holds the coming set. */
function Band({ rest, over }: { rest: Rest; over: number | null }) {
  const quiet = useReduceMotion();
  const { large, width } = useLayout();
  const short = useShort();
  const ended = over !== null;
  const { inhale, at } = useBreath(quiet || rest.paused || ended);
  const drained = useLeft(rest, quiet), filled = useCount(ended ? 1 : 0);
  const left = ended ? filled : drained;
  const tug = useSharedValue(quiet ? 0 : 1);
  useEffect(() => {
    if (quiet) return;
    tug.value = 1;
    tug.value = withSpring(0, spring.snap);
  }, [quiet, rest.total, tug]);
  const level = useSharedValue(0);
  useEffect(() => {
    if (!ended) { level.value = 0; return; }
    level.value = quiet ? 1 : withSpring(1, spring.stretch);
    if (!quiet) tug.value = withSequence(withTiming(1, { duration: 120 }), withSpring(0, spring.stretch));
  }, [ended, level, quiet, tug]);
  const beatNow = rest.seconds <= 5 && !rest.paused && !ended;
  const knock = useSharedValue(1);
  useEffect(() => {
    if (beatNow && !quiet) knock.value = withSequence(withTiming(1.05, { duration: 90 }), withSpring(1, spring.snap));
  }, [beatNow, knock, quiet, rest.seconds]);
  const stretch = useAnimatedStyle(() => ({ transform: [{ rotate: (level.value - 1) * sizes.lean + 'deg' },
    { scaleX: 1 + at.value * 0.075 + tug.value * 0.16 }, { scaleY: 1 - at.value * 0.045 - tug.value * 0.14 }] }));
  const far = useAnimatedStyle(() => ({ transform: [{ scale: 1.22 + at.value * 0.2 }] }));
  const near = useAnimatedStyle(() => ({ transform: [{ scale: 1.04 + at.value * 0.12 }] }));
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: knock.value }] }));
  const { loop } = sizes;
  const shape = { rx: loop.x, ry: loop.y, band: loop.band };
  const box = `0 0 ${loop.width} ${loop.height}`;
  const turn = `translate(${loop.width / 2} ${loop.middle})`;
  const [minutes, seconds] = clockText(rest.seconds).split(':');
  const small = short || width < 350;
  const face = small ? words.clockShort : words.clock;
  return <View style={[w.loop, large && short && w.loopLeast]}>
    {[far, near].map((style, i) => <Animated.View key={i} pointerEvents="none" aria-hidden style={[w.loopArt, !quiet && style]}>
      <Svg width="100%" height="100%" viewBox={box}>
        <Ellipse cx={loop.width / 2} cy={loop.height / 2} rx={loop.x + 14} ry={loop.y + 34} stroke={field.ripple} strokeWidth={i ? 16 : 26} fill="none"
          transform={`rotate(-5 ${loop.width / 2} ${loop.height / 2})`} />
      </Svg>
    </Animated.View>)}
    <Animated.View pointerEvents="none" aria-hidden style={[w.loopArt, stretch]}>
      <Svg width="100%" height="100%" viewBox={box}>
        <Ellipse cx={loop.width / 2 + 4} cy={loop.height - 18} rx={loop.x * 0.8} ry={13} fill={field.shade} />
        <G transform={turn}><Ring tone="lime" {...shape} left={left} ghost /></G>
      </Svg>
    </Animated.View>
    {ended ? <Arrive key="over" from="below" style={w.inside}>
      <T kind="page" style={[w.time, !small && words.clockShort]}>Set {over}</T>
      <T kind="label" style={w.breath}>Ready when you are</T>
    </Arrive> : <Animated.View style={[w.inside, !quiet && pop]}>
      <T kind="giant" style={[s.tabular, w.time, face]} testID="clock" accessibilityRole="timer" maxFontSizeMultiplier={1.2}>
        {minutes}<T kind="giant" style={[s.colon, w.time, face]}>:</T>{seconds}</T>
      <T kind="label" style={w.breath}>{rest.paused ? 'Paused' : quiet ? 'Easy breaths' : inhale ? 'Breathe in…' : '…and out'}</T>
    </Animated.View>}
  </View>;
}

const lines = ['Shake out your arms and legs.', 'Have a sip of water.', 'Let your shoulders drop.', 'Slow breaths. You’re doing well.', 'Stand tall when you’re ready.'];
/** Something kind to read that changes as the rest goes on. */
function encouragement(j: Journey, rest: Rest, last: boolean) {
  const { entry, move, seconds, total, paused } = rest;
  if (paused) return 'No hurry. Carry on when you’re ready.';
  if (seconds <= beat.last) return 'Nearly time. You’ve got this.';
  const spent = Math.floor((total - seconds) / beat.line);
  if (spent > 0) return lines[(spent - 1 + entry.number) % lines.length];
  const prior = previous(j.data.history, move.id);
  const { unit } = j.data.prefs;
  if (move.kind === 'weighted' && prior?.kg != null && entry.kg !== null && entry.kg > prior.kg + 0.05) {
    return displayNumber(Math.round((shownLoad(entry.kg, unit) - shownLoad(prior.kg, unit)) * 10) / 10) + ' ' + unit + ' more than last time.';
  }
  if (prior?.reps != null && entry.reps !== null && entry.reps > prior.reps && (prior.kg ?? 0) <= (entry.kg ?? 0)) return 'More reps than last time.';
  return last ? move.name + ', all done. Lovely.' : 'Nice set. Catch your breath.';
}

export function Picture({ move, size = 1 }: { move: Move; size?: number }) {
  return <View style={[w.picture, size !== 1 && { width: w.picture.width * size, height: w.picture.height * size }]}>
    {move.movement ? <Image accessible={false} source={portraits[move.movement]} resizeMode="contain"
      style={[w.pictureImage, size !== 1 && { width: w.pictureImage.width * size, height: w.pictureImage.height * size }]} />
      : <Icon name="bell" tint={color.action} />}
  </View>;
}

/** The set after this rest: usually the next one in order, or one picked while resting. */
export type Up = { move: Move; number: number; numbers: Draft };

/** Rest as its own place: the band loses length as time passes, with the set behind you on one side and the next on the other. */
export function RestView({ j, run, rest, up, over, skip, back, ahead }: {
  j: Journey; run: Training; rest: Rest; up: Up;
  /** Time has run out by itself. The coming set is announced for a moment, and any tap goes on. */
  over: boolean; skip(): void; back(): void; ahead(): void;
}) {
  const { large, width } = useLayout();
  const { unit } = j.data.prefs;
  const reason = pending(j.data);
  const { move } = up;
  const changed = rest.move.key !== move.key;
  const before = setsOf(run.session, rest.move);
  const place = before.findIndex(set => set.id === rest.entry.id) + 1;
  const short = useShort();
  const talk = over ? move.name : encouragement(j, rest, before.length >= rest.move.sets);
  // The cards pass under the finger as the field rises, so they wait too.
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
  return <Field tint={field.rest} footer={over ? <Action label={`Start set ${up.number}`} kind="lime" icon="play" testID="primary" onPress={skip} />
    : <Action label="Skip rest" kind="secondary" testID="primary" onPress={guard(skip)} reason={reason} />}>
    <View style={w.restBody} {...swipe.panHandlers}>
      <View style={w.logged}>
        <Icon name="check" size={20} />
        <View style={s.fill}>
          {changed && <T kind="caption">{rest.move.name}</T>}
          <T kind="label" accessibilityLiveRegion="polite">Logged {setLine(rest.entry, rest.move, unit)}</T>
        </View>
        {!over && <Action kind="chip" label="Undo" onPress={rest.undo} reason={reason} />}
      </View>
      <Band rest={rest} over={over ? up.number : null} />
      <View style={w.talk}>
        {over ? <View style={w.roundSpace} /> : <Squeeze accessibilityRole="button" accessibilityLabel={rest.paused ? 'Resume rest' : 'Pause rest'}
          onPress={() => { if (!reason) rest.toggle(); }} accessibilityState={{ disabled: !!reason }} aria-disabled={!!reason} style={w.roundKey}>
          <Icon name={rest.paused ? 'play' : 'pause'} tint={color.surface} /></Squeeze>}
        <Arrive key={talk} from="below" style={w.talkText}><T kind={short ? 'label' : 'sub'} style={[s.centered, w.onField]} accessibilityLiveRegion={over ? 'polite' : 'none'}
          accessibilityLabel={over ? `Rest is over. ${move.name}, set ${up.number}. Ready when you are.` : undefined}>{talk}</T></Arrive>
        {over ? <View style={w.roundSpace} /> : <Squeeze accessibilityRole="button" accessibilityLabel="+15s" accessibilityHint="Rest a little longer."
          onPress={() => { if (!reason) rest.extend(); }} accessibilityState={{ disabled: !!reason }} aria-disabled={!!reason} style={w.roundKey}>
          <T kind="label" style={w.onField}>+15s</T></Squeeze>}
      </View>
    </View>
    <View style={[w.cards, large && s.wrap]}>
      <Arrive from="left"><Squeeze accessibilityRole="button" accessibilityLabel={`Look back at ${rest.move.name} set ${place}`}
        accessibilityHint="Check or fix it while the rest keeps going." onPress={guard(back)} style={[w.card, w.cardBack]}>
        <View style={w.cardFill} />
        <Icon name="back" size={18} tint={color.surface} />
        <T kind="small" style={w.onField}>Look back</T><T kind="small" style={w.onFieldSoft}>Set {place}</T>
      </Squeeze></Arrive>
      <Arrive index={1} style={s.fill}><Squeeze accessibilityRole="button" onPress={guard(ahead)} style={[w.card, w.cardNext]}
        accessibilityLabel={`Preview ${move.name} set ${up.number} of ${move.sets}, ${setLine(up.numbers, move, unit)}`}
        accessibilityHint="See the exercise while the rest keeps going.">
        <View style={w.cardFill} />
        {!large && <Picture move={move} size={width < 380 ? 0.8 : 1} />}
        <View style={s.fill}>
          <T kind="small" style={w.onFieldSoft}>Set {up.number} of {move.sets}</T>
          <T kind="label" style={w.onField}>{move.name}</T>
          <T kind="small" style={w.onField}>{setLine(up.numbers, move, unit)}</T>
        </View>
        <Icon name="next" size={18} tint={color.surface} />
      </Squeeze></Arrive>
    </View>
    {over && <Pressable accessible={false} aria-hidden focusable={false} onPress={skip} style={w.over} />}
  </Field>;
}

/** Rest keeps counting here while someone looks around, and this is the way back to it. */
export function RestPill({ rest, onPress }: { rest: Rest | null; onPress(): void }) {
  const label = rest ? `Back to rest, ${clockText(rest.seconds)} left` : 'Rest is over. On to the next set';
  return <Squeeze accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[w.pill, !rest && w.pillDone]}>
    <Icon name={rest ? 'back' : 'next'} size={18} tint={rest ? color.surface : color.ink} />
    <T kind="label" style={[s.tabular, !!rest && w.onField]}>{rest ? (rest.paused ? 'Rest paused ' : 'Rest ') + clockText(rest.seconds) : 'Rest is over. Next set'}</T>
  </Squeeze>;
}

/** The set just done, open to a correction. Saving here leaves the rest running. */
export function LookBack({ j, run, entry, move, close }: { j: Journey; run: Training; entry: Entry; move: Move; close(): void }) {
  const short = useShort();
  const { unit } = j.data.prefs;
  const reason = pending(j.data);
  const start = entry.kg === null ? null : shownLoad(entry.kg, unit);
  const [load, setLoad] = useState(start), [reps, setReps] = useState(entry.reps ?? 0);
  const place = setsOf(run.session, move).findIndex(set => set.id === entry.id) + 1;
  const source = move.kind.startsWith('source-');
  const changed = !source && (load !== start || reps !== entry.reps);
  const save = () => {
    j.data.save({ ...entry, reps, kg: move.kind === 'weighted' && load !== null ? kgFromDisplay(load, unit) : entry.kg });
    close();
  };
  const remove = () => { close(); if (run.rest?.entry.id === entry.id) run.rest.undo(); else run.remove(entry); };
  return <Page id="tempo-workout" footer={changed ? <Action label="Save changes" icon="check" testID="primary" onPress={save} reason={reason} />
    : source ? <Action label="Change this set" testID="primary" onPress={() => { close(); run.edit(entry); }} reason={reason} />
      : <Action label={run.rest ? 'Back to rest' : 'On to the next set'} testID="primary" onPress={close} />}>
    <RestPill rest={run.rest} onPress={close} />
    <Arrive from="left" style={s.grow}>
      <T kind={short ? 'sub' : 'title'} accessibilityRole="header" testID="heading" style={[s.centered, s.top8]}>{move.name}</T>
      <T style={[s.centered, s.muted]}>Set {place} of {move.sets}, done</T>
      <FigureStage j={j} move={move} loops={place} />
      {!short && <T kind="value" style={[s.centered, s.top8]}>{setLine({ ...entry, reps, kg: load === null ? entry.kg : kgFromDisplay(load, unit) }, move, unit)}</T>}
    </Arrive>
    {!source && <Fields move={move} unit={unit} weight={load} reps={reps} changeLoad={setLoad} changeReps={setReps} reason={reason} />}
    <Action label="Remove this set" kind="link" onPress={remove} reason={reason} />
  </Page>;
}
