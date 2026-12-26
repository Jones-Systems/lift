// The stage: the movement for the set in hand, shown on a piece of cut paper with its one cue beside it. The
// picture never leaves. When the movement changes, the figure stands up and goes into the new one; when a rest
// begins, the small sun moves in behind it, opens, and breathes while the light around it runs down. Only the words turn
// over. Pausing holds everything still, in place.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { Icon, type IconName } from '../../../shared/icons';
import { PaperFigure, type FigureMovement } from '../../../shared/illustration';
import { fadeTiming, haptic, motionEasing, timingConfig } from '../../../shared/motion';
import { PressFeedback } from '../../../shared/motionPrimitives';
import { MotionProvider, useReduceMotion } from '../../../shared/motionProvider';
import { T, useFlowEnv, useGlyph } from '../../kit';
import { Target } from '../contract';
import { clock, MOVES, targets, type Block, type MoveId, type SetItem } from '../model';
import { Turn } from '../turn';
import { changeRest, restLeft, useNow, type Rest } from './workoutRest';
import { amountWords, heldAt as heldPose } from './workoutFigure';
import { workout as w } from './workout.tokens';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const };

/** A short phone screen at ordinary text size: the picture and the words both take less height. */
export const useShort = () => { const { height, large } = useFlowEnv(); return !large && height < w.shortBelow; };

/** Small rounded action used on the stage. */
function Pill({ label, full, icon, onPress, testID, plain }: { label: string; full?: string; icon: IconName; onPress: () => void; testID: string; plain: boolean }) {
  const short = useShort();
  const glyph = useGlyph('inline');
  return (
    <PressFeedback testID={testID} accessibilityLabel={full ?? label} onPress={onPress} haptic="selection" style={[s.pill, short && s.pillShort]}>
      {plain ? null : <Icon name={icon} size={glyph} />}
      <T role="bodyStrong" style={s.pillLabel}>{label}</T>
    </PressFeedback>
  );
}

/* ---------------- the figure ---------------- */

const kindOf = (movement: FigureMovement) => (movement === 'hinge' || movement === 'push' || movement === 'stand' ? movement : 'squat');

/**
 * The one figure on the stage. It keeps its own time through each rep, so a pause holds the very pose it is in.
 * For a new movement it first stands up, which is where every standing movement starts, and then goes into the new
 * one. To or from the floor there is no shared pose, so the two pictures cross. The stage is never empty.
 */
function Performer({ movement, still, size, label }: { movement: FigureMovement; still: boolean; size: number; label: string }) {
  const reduce = useReduceMotion();
  const k = w.stage;
  const [shown, setShown] = useState(movement);
  /** On its way out while the next one comes in. */
  const [leaving, setLeaving] = useState<FigureMovement | null>(null);
  const phase = useSharedValue(reduce ? heldPose(movement) : 0);
  const parting = useSharedValue(0);
  const cross = useSharedValue(1);
  const kind = kindOf(shown);
  const cycle = kind === 'stand' ? 0 : k.cycle[kind];
  const running = !still && !reduce && cycle > 0;
  useEffect(() => {
    if (!running) return undefined;
    // Finishes the rep it is in, from the very pose it holds, then keeps going round. A clip ends in the pose it
    // starts with, so neither the join nor the loop shows.
    const turn = (ms: number) => withTiming(1, timingConfig(ms, false, motionEasing.linear));
    phase.value = withSequence(turn(cycle * (1 - phase.value)), withRepeat(withSequence(withTiming(0, { duration: 0 }), turn(cycle)), -1));
    return () => cancelAnimation(phase);
    // `shown` is here because a new movement starts a rep of its own.
  }, [running, cycle, shown, phase]);
  useLayoutEffect(() => {
    if (shown === movement) return undefined;
    if (reduce) { phase.value = heldPose(movement); setShown(movement); return undefined; }
    const floor = kindOf(shown) === 'push' || kindOf(movement) === 'push';
    const up = kindOf(shown) === 'push' ? 0 : k.rise;
    cancelAnimation(phase);
    if (up) phase.value = withTiming(phase.value > 0.5 ? 1 : 0, timingConfig(up, false, motionEasing.inOut));
    const id = setTimeout(() => {
      if (floor) {
        parting.value = phase.value;
        setLeaving(shown);
        cross.value = 0;
        cross.value = withTiming(1, timingConfig(k.cross, false));
      }
      phase.value = k.start;
      // Held still, the figure goes on into the telling moment of the new movement and stays there.
      if (still) phase.value = withTiming(heldPose(movement), timingConfig(k.settle, false, motionEasing.inOut));
      setShown(movement);
    }, up);
    return () => clearTimeout(id);
    // `still` is read at the moment of the change only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movement, shown, reduce]);
  useEffect(() => {
    if (!leaving) return undefined;
    const id = setTimeout(() => setLeaving(null), k.cross);
    return () => clearTimeout(id);
  }, [leaving, k.cross]);
  const coming = useAnimatedStyle(() => ({ opacity: cross.value }));
  const going = useAnimatedStyle(() => ({ opacity: 1 - cross.value }));
  const draw = (which: FigureMovement, at: SharedValue<number>, name: string | null) => {
    const tall = size * k.figure[kindOf(which)];
    // The time comes from `at`, which stands still under Reduce Motion, so the figure may follow it there too.
    return (
      <MotionProvider reduceMotion={false}>
        <PaperFigure testID={name ? 'voice-stage-figure' : undefined} movement={which} state="demo" progress={at} size={tall} label={name ?? undefined} decorative={!name} style={{ marginLeft: (size - tall) / 2 }} />
      </MotionProvider>
    );
  };
  return (
    <>
      {leaving ? <Animated.View {...hidden} style={[s.figure, going]}>{draw(leaving, parting, null)}</Animated.View> : null}
      <Animated.View style={[s.figure, coming]}>{draw(shown, phase, label)}</Animated.View>
    </>
  );
}

/* ---------------- the picture ---------------- */

const Ring = Animated.createAnimatedComponent(Circle);

/** The light around the sun: full when the rest begins, gone when it ends. */
function Light({ rest, heldAt, over, gone, size }: { rest: Rest; heldAt: number | null; over: boolean; gone: boolean; size: number }) {
  const line = w.rest.ring;
  const radius = (size - line) / 2;
  const around = 2 * Math.PI * radius;
  const share = useSharedValue(1);
  const { endsAt, totalMs } = rest;
  // The words follow the real clock; if the app was away, the light catches up with them here.
  useEffect(() => { if (over) { cancelAnimation(share); share.value = 0; } }, [over, share]);
  useEffect(() => {
    if (gone) { cancelAnimation(share); return; }
    const left = restLeft({ ...rest, endsAt, totalMs }, heldAt, Date.now());
    const now = left / totalMs;
    if (heldAt !== null) { cancelAnimation(share); share.value = now; return; }
    // Time added springs the light back first; then it keeps to the clock, also under Reduce Motion.
    const refill = Math.min(w.rest.refill, left);
    share.value = withSequence(
      withTiming(Math.max(0, left - refill) / totalMs, timingConfig(refill, false)),
      withTiming(0, timingConfig(left - refill, false, motionEasing.linear)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt, totalMs, heldAt, gone, share]);
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: around * (1 - Math.min(1, Math.max(0, share.value))), strokeOpacity: share.value <= 0.004 ? 0 : 1 }));
  return (
    <Svg width={size} height={size} style={s.ring}>
      <Circle cx={size / 2} cy={size / 2} r={radius} stroke={w.color.ringTrack} strokeWidth={line} fill="none" />
      <Ring cx={size / 2} cy={size / 2} r={radius} stroke={w.color.ring} strokeWidth={line} strokeLinecap="round" fill="none" strokeDasharray={around} animatedProps={drawn} />
    </Svg>
  );
}

/** True once this rest's time is up. It watches the clock itself, so time spent away from the app counts too. */
function useOver(rest: Rest | null, heldAt: number | null) {
  const [over, setOver] = useState(false);
  useEffect(() => {
    const up = () => rest !== null && restLeft(rest, heldAt, Date.now()) <= 0;
    setOver(up());
    if (!rest || heldAt !== null || up()) return undefined;
    const id = setInterval(() => {
      if (!up()) return;
      clearInterval(id);
      setOver(true);
      haptic('success');
    }, w.rest.tick);
    return () => clearInterval(id);
  }, [rest, heldAt]);
  return over;
}

function Picture({ art, movement, label, rest, heldAt }: { art: number; movement: FigureMovement; label: string; rest: Rest | null; heldAt: number | null }) {
  const { compact, large } = useFlowEnv();
  const short = useShort();
  const reduce = useReduceMotion();
  const r = w.rest;
  const k = w.stage;
  const resting = rest !== null;
  const paused = heldAt !== null;
  const over = useOver(rest, heldAt);
  // The ring leaves with the sun, so it needs its last rest a moment longer.
  const kept = useRef(rest);
  if (rest) kept.current = rest;

  /** 0: the small sun beside the figure. 1: the open sun behind it. */
  const day = useSharedValue(resting ? 1 : 0);
  const breath = useSharedValue(0);
  const trail = useSharedValue(0);
  const calm = useSharedValue(paused ? 1 : 0);
  const cheer = useSharedValue(0);
  useEffect(() => { day.value = reduce ? (resting ? 1 : 0) : withSpring(resting ? 1 : 0, w.motion.glide); }, [resting, reduce, day]);
  useEffect(() => { calm.value = withTiming(paused && !resting ? 1 : 0, fadeTiming(reduce)); }, [paused, resting, reduce, calm]);
  useEffect(() => { if (over && !reduce) cheer.value = withSequence(withTiming(1, timingConfig(240, false)), withSpring(0, w.motion.glide)); }, [over, reduce, cheer]);
  useEffect(() => {
    if (!resting || paused || reduce) {
      const to = withTiming(resting ? 0.5 : 0, timingConfig(400, reduce));
      breath.value = to;
      trail.value = to;
      return undefined;
    }
    const cycle = () => withRepeat(withSequence(withTiming(1, timingConfig(r.breathIn, false, motionEasing.inOut)), withTiming(0, timingConfig(r.breathOut, false, motionEasing.inOut))), -1);
    breath.value = 0;
    trail.value = 0;
    breath.value = cycle();
    trail.value = withDelay(160, cycle());
    return () => { cancelAnimation(breath); cancelAnimation(trail); };
  }, [resting, paused, reduce, breath, trail, r]);

  const dx = art * (k.sun.x - 0.5) + (large ? 0 : art * 0.02);
  const dy = art * (k.sun.y - 0.5);
  const small = k.sun.size / r.sun;
  const tucked = (k.sun.size * r.glowTucked) / r.glow;
  const sun = useAnimatedStyle(() => {
    const d = day.value;
    const open = r.sunRest + breath.value * r.sunGrow + cheer.value * 0.03;
    return { transform: [{ translateX: dx * (1 - d) }, { translateY: dy * (1 - d) }, { scale: Math.max(0, small + (open - small) * d) }] };
  });
  const glow = useAnimatedStyle(() => {
    const d = day.value;
    const open = r.glowRest + trail.value * r.glowGrow + cheer.value * 0.05;
    return { transform: [{ translateX: dx * (1 - d) }, { translateY: dy * (1 - d) }, { scale: Math.max(0, tucked + (open - tucked) * d) }] };
  });
  const ring = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, (day.value - r.ringFrom) / (1 - r.ringFrom))), transform: [{ scale: 0.7 + day.value * 0.3 }] }));
  // Behind it the figure stands a little further back, and breathes with the sun.
  const back = r.figure / k.figure.stand;
  const figure = useAnimatedStyle(() => {
    const d = day.value;
    const size = 1 + (back - 1) * d;
    return { transformOrigin: 'bottom', transform: [{ translateY: -art * 0.1 * d }, { scaleX: size * (1 + breath.value * r.figureGrow * 0.6 * d) }, { scaleY: size * (1 + breath.value * r.figureGrow * d) }] };
  });
  const quiet = useAnimatedStyle(() => ({ opacity: calm.value }));

  const bleed = large || compact || short ? k.bleedShort : k.bleed;
  const paper = art + bleed;
  const disc = (share: number) => ({ width: art * share, height: art * share, left: (art * (1 - share)) / 2, top: (art * (1 - share)) / 2 });
  const blob = (fill: string) => <Svg width={paper} height={art} viewBox={`0 0 ${k.box} ${k.box}`} preserveAspectRatio="none"><Path d={k.blobs.squat} fill={fill} /></Svg>;
  return (
    <View style={{ width: art, height: art }}>
      <View {...hidden} style={[s.paper, { width: paper, height: art, left: -bleed }]}>
        {blob(w.color.blob)}
        <Animated.View style={[StyleSheet.absoluteFill, quiet]}>{blob(w.color.blobCalm)}</Animated.View>
      </View>
      <Animated.View {...hidden} style={[s.disc, s.glow, disc(r.glow), glow]} />
      <Animated.View {...hidden} style={[s.disc, s.sun, disc(r.sun), sun]} />
      {kept.current ? (
        <Animated.View {...hidden} style={[s.disc, disc(r.ringShare), ring]}>
          <Light rest={kept.current} heldAt={heldAt} over={over} gone={!resting} size={art * r.ringShare} />
        </Animated.View>
      ) : null}
      <Animated.View style={[StyleSheet.absoluteFill, figure]}>
        <Performer movement={resting ? 'stand' : movement} still={paused} size={art} label={resting ? 'The paper figure stands and breathes' : label} />
      </Animated.View>
    </View>
  );
}

/* ---------------- the words ---------------- */

const names = (compact: boolean) => (compact ? 'sectionTitle' as const : 'exerciseTitle' as const);

/** What the breath and the clock say, second by second. */
function RestClock({ rest, heldAt }: { rest: Rest; heldAt: number | null }) {
  const { compact, large } = useFlowEnv();
  const paused = heldAt !== null;
  const now = useNow(w.rest.tick, !paused);
  const left = restLeft(rest, heldAt, Math.max(now, rest.startedAt));
  const over = left <= 0;
  const beat = Math.max(0, now - rest.startedAt) % (w.rest.breathIn + w.rest.breathOut);
  const line = paused ? 'Paused' : over ? 'All rested' : beat < w.rest.breathIn ? 'Breathe in…' : '…and out';
  const time = clock(Math.ceil(left / 1000));
  return (
    <>
      <Turn face={line}><T role="bodyStrong" tone="action">{line}</T></Turn>
      {over ? <T>Go whenever you feel ready.</T> : (
        <T role={compact || large ? 'pageTitle' : 'stat'} accessibilityRole="timer" accessibilityLabel={`${time} of rest left`} style={s.count}>{time}</T>
      )}
    </>
  );
}

export type Upcoming = Readonly<{ move: MoveId; number: number; sameMove: boolean }>;

export function Stage({ moveId, block, set, setIndex, peek, heldAt, rest, doneNumber, next, width, onUndo }: {
  moveId: MoveId; block: Block; set: SetItem; setIndex: number;
  /** Looking at an exercise that is not the current one. */
  peek: 'earlier' | 'later' | null;
  heldAt: number | null; rest: Rest | null;
  /** The set just logged, and what comes after the rest. */
  doneNumber: number; next: Upcoming; width: number; onUndo: () => void;
}) {
  const { compact, large } = useFlowEnv();
  const short = useShort();
  const k = w.stage;
  const move = MOVES[moveId];
  const paused = heldAt !== null && !peek;
  const art = large ? (compact ? k.largeCompact : k.large) : width * (short ? k.shareShort : compact ? k.shareCompact : k.share);
  const amount = amountWords(peek ? `${block.sets.length} sets of ${set.reps}` : `${set.reps} reps`, set.kg, peek !== null);
  const above = peek === 'earlier' ? 'You’ve finished this' : peek === 'later' ? 'Coming up' : `Set ${setIndex + 1} of ${block.sets.length}`;
  const then = next.sameMove ? `Then set ${next.number}` : `Then ${MOVES[next.move].name}`;

  // The words come in two parts. Beside the picture they follow each other; with large text the first part goes
  // above, so the name and the amount are read before anything has to be scrolled.
  const [head, side] = rest ? [
    <View key="head" style={s.lines}>
      <RestClock rest={rest} heldAt={heldAt} />
      <Turn face={then}><T role="bodyStrong">{then}</T></Turn>
    </View>,
    <View key="side" style={[s.pills, short && s.pillsRow]}>
      <Pill testID="voice-rest-add" label="+30 sec" full="Add 30 seconds of rest" icon="timer" plain={short || large} onPress={() => changeRest(w.rest.add)} />
      <Pill testID="voice-rest-undo" label={compact || large ? 'Undo' : `Undo set ${doneNumber}`} full={`Undo set ${doneNumber}`} icon="undo-2" plain={short || large} onPress={onUndo} />
    </View>,
  ] : paused ? [
    <View key="head" style={s.lines}>
      <T role={names(compact)} accessibilityRole="header">Paused</T>
      <T role="bodyStrong">{`Next, set ${setIndex + 1}: ${move.name}`}</T>
    </View>,
    <T key="side">Take all the time you need.</T>,
  ] : [
    <View key="head" style={s.lines}>
      <T role="meta" tone="secondary">{above}</T>
      <T role={names(compact)} accessibilityRole="header">{move.name}</T>
      <T role="bodyStrong">{amount}</T>
    </View>,
    <T key="side" role={compact || large ? 'meta' : 'body'} style={large ? null : s.cue}>{move.cue}</T>,
  ];
  const face = rest ? `rest|${rest.after}` : paused ? `paused|${moveId}|${setIndex}` : `${moveId}|${block.id}|${setIndex}|${set.reps}|${set.kg}|${peek ?? ''}`;
  // While resting, these words are the rest the coach can change. The wrapper stays outside the turning paper, so
  // the coach always has one live thing to point at.
  const about = rest ? targets.rest : targets.block(block.id);
  const picture = <Picture art={art} movement={move.movement} label={`${move.name}, shown by the paper figure`} rest={rest} heldAt={heldAt} />;
  if (large) {
    return (
      <View style={s.stacked}>
        <Target id={about}><Turn face={face}>{head}</Turn></Target>
        <View style={s.split}>{picture}<Turn face={face} style={s.words}>{side}</Turn></View>
      </View>
    );
  }
  return (
    <View style={[s.split, { minHeight: short ? k.heightShort : compact ? k.heightCompact : k.height }]}>
      {picture}
      <Target id={about} style={s.words}><Turn face={face}><View style={s.lines}>{head}{side}</View></Turn></Target>
    </View>
  );
}

const s = StyleSheet.create({
  split: { flexDirection: 'row', alignItems: 'center', gap: w.stage.gap },
  stacked: { gap: w.gap.tight },
  words: { flex: 1 },
  lines: { gap: w.gap.hair },
  paper: { position: 'absolute', top: 0 },
  figure: { position: 'absolute', bottom: 0, left: 0 },
  cue: { marginTop: w.gap.hair },
  disc: { position: 'absolute', borderRadius: w.capsule },
  sun: { backgroundColor: w.color.sun },
  glow: { backgroundColor: w.color.sunSoft },
  ring: { transform: [{ rotate: '-90deg' }] },
  count: { fontVariant: ['tabular-nums'] },
  pills: { gap: w.gap.hair, marginTop: w.gap.hair },
  pillsRow: { flexDirection: 'row', flexWrap: 'wrap' },
  pill: { minHeight: w.rest.button, flexDirection: 'row', alignItems: 'center', gap: w.gap.tight, paddingHorizontal: w.gap.page, borderRadius: w.capsule, backgroundColor: w.color.round, boxShadow: w.shadow.round, alignSelf: 'flex-start' },
  pillShort: { minHeight: w.rest.buttonShort },
  pillLabel: { flexShrink: 1 },
});
