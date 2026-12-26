// This exercise's sets as hand-cut paper tickets, side by side. The next one to do stands forward under a strip
// of tape; a finished one gets a stamp; one the coach has swapped turns over onto warm paper with its new
// movement drawn on it.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Icon } from '../../../shared/icons';
import { timingConfig } from '../../../shared/motion';
import { useReduceMotion } from '../../../shared/motionProvider';
import { T, useFlowEnv } from '../../kit';
import { Target, useStage } from '../contract';
import { loadWords, MOVES, targets, type Block, type SetItem } from '../model';
import { lettering } from '../tokens';
import { Deal, Turn } from '../turn';
import { HeldFigure } from './workoutFigure';
import { workout as w } from './workout.tokens';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const };
const c = w.sets;

type Lay = Readonly<{ widths: readonly number[]; lefts: readonly number[]; total: number; scrolls: boolean; grow: number }>;

function lay(sets: readonly SetItem[], currentId: string | null, width: number, grow: number): Lay {
  const natural = sets.map((set) => (set.done ? (set.kg === null ? c.doneWords : c.done) : set.id === currentId ? c.now : set.kg === null ? c.nextWords : c.next) * grow);
  const gaps = c.gap * (sets.length - 1);
  const fit = (width - gaps) / natural.reduce((sum, value) => sum + value, 0);
  const scrolls = fit < c.minFit;
  const widths = natural.map((value) => value * (scrolls ? 1 : Math.min(fit, c.maxFit)));
  const lefts = widths.map((_value, index) => widths.slice(0, index).reduce((sum, value) => sum + value + c.gap, 0));
  return { widths, lefts, total: widths.reduce((sum, value) => sum + value, gaps), scrolls, grow };
}

/** Glides a ticket to its new place when its neighbours change size, and hops the one whose turn it is. */
function Place({ left, now, children, width }: { left: number; now: boolean; width: number; children: ReactNode }) {
  const reduce = useReduceMotion();
  const was = useRef({ left, now });
  const shift = useSharedValue(0);
  const size = useSharedValue(1);
  const lift = useSharedValue(now ? c.lift : 0);
  useLayoutEffect(() => {
    const before = was.current;
    was.current = { left, now };
    if (reduce) { lift.value = now ? c.lift : 0; return; }
    if (before.left !== left) { shift.value = before.left - left; shift.value = withSpring(0, w.motion.turn); }
    if (before.now === now) return;
    lift.value = withSpring(now ? c.lift : 0, w.motion.hop);
    if (now) { size.value = w.motion.hopIn; size.value = withSpring(1, w.motion.hop); }
  }, [left, now, reduce, shift, size, lift]);
  const placed = useAnimatedStyle(() => ({ transform: [{ translateX: shift.value }, { translateY: lift.value }, { scale: size.value }] }));
  return <Animated.View style={[{ width }, now && s.front, placed]}>{children}</Animated.View>;
}

/** The mark a logged set gets: it comes down hard, then sits a little crooked. */
function Stamp({ fresh }: { fresh: boolean }) {
  const reduce = useReduceMotion();
  const p = useSharedValue(fresh && !reduce ? 0 : 1);
  useEffect(() => {
    if (fresh && !reduce) p.value = withSpring(1, w.motion.hop);
    // Plays once, when the set is logged.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const down = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value * 4), transform: [{ scale: c.stampFrom + (1 - c.stampFrom) * p.value }, { rotate: `${c.stampTurn * p.value}deg` }] }));
  return <Animated.View style={[s.stamp, down]}><Icon name="check" color={w.color.onStamp} /></Animated.View>;
}

/** Presses the ticket down for a moment as its stamp lands. */
function Press({ on, children }: { on: boolean; children: ReactNode }) {
  const reduce = useReduceMotion();
  const was = useRef(on);
  const dip = useSharedValue(0);
  useEffect(() => {
    if (on && !was.current && !reduce) dip.value = withDelay(60, withSequence(withTiming(1, timingConfig(80, false)), withSpring(0, w.motion.hop)));
    was.current = on;
  }, [on, reduce, dip]);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: 1 - dip.value * 0.1 }, { rotate: `${dip.value * -3}deg` }] }));
  return <Animated.View style={pressed}>{children}</Animated.View>;
}

function Ticket({ set, number, now, swapped, fresh, height, cut, grow }: {
  set: SetItem; number: number; now: boolean; swapped: boolean; fresh: boolean; height: number; cut: number; grow: number;
}) {
  const move = MOVES[set.move];
  const [topLeft, topRight, bottomRight, bottomLeft] = c.cuts[cut % c.cuts.length];
  const label = `Set ${number}, ${move.name}${swapped ? ', swapped by your coach' : ''}, ${set.reps} reps, ${loadWords(set.kg)}, ${set.done ? 'done' : now ? 'next to do' : 'to do'}`;
  return (
    <View accessible accessibilityLabel={label} style={[s.ticket, now ? s.now : set.done ? s.done : s.next, swapped && s.swapped, now && swapped && s.nowSwapped, {
      minHeight: height, borderTopLeftRadius: topLeft, borderTopRightRadius: topRight, borderBottomRightRadius: bottomRight, borderBottomLeftRadius: bottomLeft,
    }]}>
      <T role={now ? 'bodyStrong' : 'meta'} tone={now ? 'ink' : 'secondary'} style={s.centre}>Set {number}</T>
      {set.done ? <Stamp fresh={fresh} /> : swapped ? <HeldFigure movement={move.movement} size={c.figure * grow} style={s.drawn} /> : null}
      {swapped ? <T role="meta" style={[s.centre, s.strong]}>{move.name}</T> : null}
      {set.done || swapped ? <T role="meta" style={s.centre}>{set.reps} reps</T> : (
        <View style={s.reps}>
          <T role={now ? 'exerciseTitle' : 'sectionTitle'} style={s.centre}>{set.reps}</T>
          <T role="meta" style={s.centre}>reps</T>
        </View>
      )}
      {set.done && swapped ? null : <T role="meta" style={[s.centre, now && !swapped && s.strong]}>{loadWords(set.kg)}</T>}
    </View>
  );
}

export function SetRow({ block, currentId, freshId, width }: { block: Block; currentId: string | null; freshId: string | null; width: number }) {
  const { fontScale, gutter } = useFlowEnv();
  const scroller = useRef<ScrollView>(null);
  const reduce = useReduceMotion();
  const grow = 1 + Math.max(0, fontScale - 1) * c.growWithText;
  const plan = lay(block.sets, currentId, width, grow);
  const at = Math.max(0, block.sets.findIndex((set) => set.id === currentId));
  const { scrolls } = plan;
  // Shows as many of the coming sets as it can while the current one stays whole.
  const end = Math.max(0, plan.total - width);
  const { working } = useStage();
  // While the coach changes a set, that one comes into view, and it stays there afterwards.
  const changing = block.sets.findIndex((set) => targets.set(set.id) === working);
  const seen = useRef(-1);
  if (changing >= 0) seen.current = changing; else if (seen.current >= 0 && block.sets[seen.current]?.move === block.move) seen.current = -1;
  const lead = seen.current >= 0 ? seen.current : at;
  const start = end <= plan.lefts[lead] ? end : Math.max(0, plan.lefts[lead] - c.peek);
  useEffect(() => { if (scrolls) scroller.current?.scrollTo({ x: start, animated: !reduce }); }, [scrolls, start, reduce]);
  const row = (
    <View style={s.row}>
      {block.sets.map((set, index) => {
        const now = set.id === currentId;
        const swapped = set.move !== block.move;
        const height = (now ? c.heightNow : set.done ? c.heightDone : c.heightNext) * grow;
        return (
          <Deal key={set.id} index={index}>
            <Place left={plan.lefts[index]} width={plan.widths[index]} now={now}>
              <View style={{ transform: [{ rotate: now ? '0deg' : c.tilt[index % c.tilt.length] }] }}>
                <Target id={targets.set(set.id)} radius={c.cuts[0][0]}>
                  <Press on={set.done}>
                    <Turn face={`${set.move}|${set.reps}|${set.kg}`}>
                      <Ticket set={set} number={index + 1} now={now} swapped={swapped} fresh={set.id === freshId} height={height} cut={index} grow={grow} />
                      {swapped ? <View style={s.badge} {...hidden}><Icon name="repeat" size="inline" color={w.color.onBadge} /></View> : null}
                      {now ? <View style={s.tape} {...hidden} /> : null}
                    </Turn>
                  </Press>
                </Target>
              </View>
            </Place>
          </Deal>
        );
      })}
    </View>
  );
  if (!scrolls) return row;
  return (
    <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -gutter, marginVertical: -c.room }}
      contentContainerStyle={[s.strip, { paddingHorizontal: gutter }]}>
      {row}
    </ScrollView>
  );
}


const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: c.gap },
  strip: { paddingVertical: c.room },
  front: { zIndex: 1 },
  ticket: { alignItems: 'center', justifyContent: 'center', gap: w.gap.tiny, paddingHorizontal: c.padX, paddingVertical: c.padY },
  done: { backgroundColor: w.color.cardDone },
  next: { backgroundColor: w.color.cardNext, boxShadow: w.shadow.card },
  now: { backgroundColor: w.color.cardNow, boxShadow: w.shadow.now },
  swapped: { backgroundColor: w.color.cardSwapped },
  nowSwapped: { boxShadow: `${w.shadow.warm}, ${w.shadow.now}` },
  centre: { textAlign: 'center' },
  strong: lettering.strong,
  reps: { alignItems: 'center' },
  stamp: { width: c.stamp, height: c.stamp, borderRadius: w.capsule, alignItems: 'center', justifyContent: 'center', backgroundColor: w.color.stamp },
  drawn: { marginTop: c.figureTop, marginBottom: c.figureBottom },
  tape: { position: 'absolute', top: c.tapeTop, alignSelf: 'center', width: c.tapeW, height: c.tapeH, backgroundColor: w.color.tape, transform: [{ rotate: c.tapeTurn }] },
  badge: { position: 'absolute', top: c.badgeTop, right: c.badgeRight, width: c.badge, height: c.badge, borderRadius: w.capsule, alignItems: 'center', justifyContent: 'center', backgroundColor: w.color.badge },
});
