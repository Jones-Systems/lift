// The movement for the set in hand, with its name, amount and one cue beside it. The person never leaves: when the
// movement changes they go into the new one, and in a rest they stand and breathe while the light behind them swells
// and falls with the breath. Dragging turns them round. Pausing holds everything still, in place.
import { useEffect, useId, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { haptic, motionEasing, timingConfig } from '../../../shared/motion';
import { useReduceMotion } from '../../../shared/motionProvider';
import { useFlowEnv } from '../../kit';
import { Person } from '../body/Person';
import { Target } from '../contract';
import { clock, MOVES, targets, type Block, type MoveId, type SetItem } from '../model';
import { voice } from '../tokens';
import { Turn, useGlide } from '../turn';
import { heading, hidden, Pill, Round, Say, Time } from '../ui';
import { changeRest, restLeft, useNow, type Rest } from './workoutRest';
import { amountWords } from './workoutWords';
import { workout as w } from './workout.tokens';

const k = w.stage;

/** The light behind the person. It breathes during a rest and is still while they work. */
export function StageLight({ breathing }: { breathing: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const reduce = useReduceMotion();
  const lit = useSharedValue<number>(k.lit);
  useEffect(() => {
    if (!breathing || reduce) { cancelAnimation(lit); lit.value = withTiming(breathing ? k.breathHigh : k.lit, timingConfig(voice.motion.look, reduce)); return undefined; }
    lit.value = k.breathLow;
    lit.value = withRepeat(withSequence(withTiming(k.breathHigh, timingConfig(w.rest.breathIn, false, motionEasing.inOut)), withTiming(k.breathLow, timingConfig(w.rest.breathOut, false, motionEasing.inOut))), -1);
    return () => cancelAnimation(lit);
  }, [breathing, reduce, lit]);
  const light = useAnimatedStyle(() => ({ opacity: lit.value, transform: [{ scale: k.breathFrom + (k.breathTo - k.breathFrom) * lit.value }] }));
  return (
    <Animated.View {...hidden} pointerEvents="none" style={[StyleSheet.absoluteFill, light]}>
      <Svg width="100%" height="100%">
        <Defs><RadialGradient id={id} cx={k.light.cx} cy={k.light.cy} rx={k.light.rx} ry={k.light.ry} fx={k.light.cx} fy={k.light.cy}>
          {k.light.stops.map(([offset, color, opacity]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />)}
        </RadialGradient></Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** Keeps the person and their light inside the column, so nothing on the page can slide sideways. The words are not in it. */
export function Clip({ children, off, style }: { children: ReactNode; /** Its content has its own place in the page. */ off?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View pointerEvents="box-none" style={[off ? null : StyleSheet.absoluteFill, s.clip, style]}>{children}</View>;
}

/** The rest that is left, as a line that runs down with the clock. */
function RestLine({ rest, heldAt }: { rest: Rest; heldAt: number | null }) {
  const [wide, setWide] = useState(0);
  const share = useSharedValue(1);
  const { endsAt, totalMs } = rest;
  useEffect(() => {
    const left = restLeft(rest, heldAt, Date.now());
    if (heldAt !== null) { cancelAnimation(share); share.value = left / totalMs; return; }
    // Time added fills the line back first; then it keeps to the clock, also under Reduce Motion.
    const refill = Math.min(w.rest.refill, left);
    share.value = withSequence(withTiming(Math.max(0, left - refill) / totalMs, timingConfig(refill, false)), withTiming(0, timingConfig(left - refill, false, motionEasing.linear)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt, totalMs, heldAt, share]);
  const drawn = useAnimatedStyle(() => ({ transform: [{ translateX: -wide * (1 - Math.min(1, Math.max(0, share.value))) }] }));
  return (
    <View {...hidden} style={s.line} onLayout={(event) => setWide(event.nativeEvent.layout.width)}>
      <Animated.View style={[s.lineLeft, drawn]} />
    </View>
  );
}

function RestWords({ rest, heldAt, then, doneNumber, onUndo }: { rest: Rest; heldAt: number | null; then: string; doneNumber: number; onUndo: () => void }) {
  const { compact, large, height } = useFlowEnv();
  const paused = heldAt !== null;
  const now = useNow(w.rest.tick, !paused);
  const left = restLeft(rest, heldAt, Math.max(now, rest.startedAt));
  const over = left <= 0;
  useEffect(() => { if (over) haptic('success'); }, [over]);
  const beat = Math.max(0, now - rest.startedAt) % (w.rest.breathIn + w.rest.breathOut);
  const line = paused ? 'Rest' : over ? 'Ready when you are' : beat < w.rest.breathIn ? 'Breathe in' : 'Breathe out';
  const time = clock(Math.ceil(left / 1000));
  return (
    <View style={s.lines}>
      <Turn face={line}><Say role="bodyStrong" tone="soft">{line}</Say></Turn>
      <Time value={time} role={compact || large || height < w.shortBelow ? 'pageTitle' : 'stat'} accessibilityRole="timer" accessibilityLabel={`${time} of rest left`} />
      <RestLine rest={rest} heldAt={heldAt} />
      <Say role="bodyStrong">{then}</Say>
      <View style={s.pills}>
        <Pill testID="voice-rest-add" label="+30 s" full="Add 30 seconds of rest" onPress={() => changeRest(w.rest.add)} />
        {compact ? <Round testID="voice-rest-undo" icon="undo-2" label={`Undo set ${doneNumber}`} onPress={onUndo} /> : <Pill testID="voice-rest-undo" label="Undo" full={`Undo set ${doneNumber}`} onPress={onUndo} />}
      </View>
    </View>
  );
}

export type Upcoming = Readonly<{ move: MoveId; number: number; sameMove: boolean }>;

export function Stage({ moveId, block, set, setIndex, peek, heldAt, rest, doneNumber, next, onUndo }: {
  moveId: MoveId; block: Block; set: SetItem; setIndex: number;
  /** Looking at an exercise that is not the current one. */
  peek: 'earlier' | 'later' | null;
  heldAt: number | null; rest: Rest | null;
  /** The set just logged, and what comes after the rest. */
  doneNumber: number; next: Upcoming; onUndo: () => void;
}) {
  const { width, gutter, compact, large, height: tall } = useFlowEnv();
  const short = tall < w.shortBelow;
  const move = MOVES[moveId];
  const paused = heldAt !== null && !peek;
  // On a narrow screen a set without weight just says its reps; its card says the rest.
  const amount = compact && set.kg === null && !peek ? `${set.reps} reps` : amountWords(peek ? `${block.sets.length} sets of ${set.reps}` : `${set.reps} reps`, set.kg);
  const above = peek === 'earlier' ? 'You’ve finished this' : peek === 'later' ? 'Coming up' : `Set ${setIndex + 1} of ${block.sets.length}`;
  const then = next.sameMove ? `Then set ${next.number}` : `Then ${MOVES[next.move].plural}`;
  // With large words the card below says how much, and on a short screen also which set, so it can come up into view.
  const brief = large && !peek;
  const high = large ? (short ? k.heightLargeShort : k.heightLarge) : short ? k.heightShort : tall >= w.tallFrom ? k.heightTall : k.height;
  const share = short || compact ? k.wordsShort : k.words;
  const words = rest ? <RestWords rest={rest} heldAt={heldAt} then={then} doneNumber={doneNumber} onUndo={onUndo} /> : (
    <View style={s.lines}>
      {brief && short ? null : <Say role="bodyStrong" tone="soft">{above}</Say>}
      <Say role={compact || short || move.name.length > 15 ? 'sectionTitle' : 'exerciseTitle'} {...heading(1)}>{move.name}</Say>
      {brief ? null : <Say role="bodyStrong">{amount}</Say>}
      {large ? null : <Say style={s.cue}>{move.cue}</Say>}
    </View>
  );
  const face = rest ? `rest|${rest.after}` : `${moveId}|${block.id}|${setIndex}|${set.reps}|${set.kg}|${peek ?? ''}`;
  // While resting, these words are the rest the coach can change, so the coach always has one live thing to point at.
  const about = rest ? targets.rest : targets.block(block.id);
  // Large words have the cue beside the person; in a rest, with no cue, the person stands in the middle.
  const cued = large && !short && !rest;
  const wide = width * (large ? (short ? 1 : k.personLarge) : short || compact ? k.personShort : k.person);
  const left = large && !short && rest ? (width - wide) / 2 : width - wide;
  const glide = useGlide(left);
  const person = (
    <Clip>
      <Animated.View style={[s.person, { left, width: wide }, glide]}>
        <StageLight breathing={rest !== null && !paused} />
        <Person testID="voice-stage-figure" move={moveId} mode={rest ? 'rest' : 'play'} paused={paused} label={rest ? 'A person standing and breathing' : `A person doing ${move.plural}. Drag to turn them.`} />
      </Animated.View>
    </Clip>
  );
  if (large) {
    return (
      <View style={s.lines}>
        <Target id={about}><Turn face={face}>{words}</Turn></Target>
        <View style={[s.stage, { minHeight: high, marginHorizontal: -gutter, paddingHorizontal: gutter }]}>
          {person}
          {cued ? <Turn face={moveId} style={{ width: `${k.cueLarge * 100}%` }}><Say>{move.cue}</Say></Turn> : null}
        </View>
      </View>
    );
  }
  return (
    <View style={[s.stage, { minHeight: high, marginHorizontal: -gutter, paddingHorizontal: gutter }]}>
      {person}
      <Target id={about} style={{ width: `${share * 100}%` }}><Turn face={face}>{words}</Turn></Target>
    </View>
  );
}

const s = StyleSheet.create({
  stage: { justifyContent: 'center' },
  clip: { overflow: 'hidden' },
  person: { position: 'absolute', top: 0, bottom: 0 },
  lines: { gap: w.gap.hair },
  cue: { marginTop: k.cue },
  line: { height: w.rest.line, borderRadius: w.capsule, overflow: 'hidden', backgroundColor: w.color.track },
  lineLeft: { ...StyleSheet.absoluteFill, borderRadius: w.capsule, backgroundColor: w.color.barNow },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: w.gap.tight, marginTop: w.gap.hair },
});
