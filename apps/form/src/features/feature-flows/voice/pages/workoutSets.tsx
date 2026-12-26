// This exercise's sets as paper cards, side by side. The next one to do stands forward, its number on gold like its
// step on the journey line; a finished one gets a tick; one the coach has changed turns over onto warm paper with a badge: a new
// movement is drawn on it, a new weight or number of reps stands under the old one, crossed out.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../../../shared/icons';
import { timingConfig } from '../../../shared/motion';
import { useReduceMotion } from '../../../shared/motionProvider';
import { T, useFlowEnv } from '../../kit';
import { Target, useStage } from '../contract';
import { loadWords, MOVES, targets, type Block, type SetItem } from '../model';
import { lettering } from '../tokens';
import { Deal, Turn } from '../turn';
import { HeldFigure } from './workoutFigure';
import { firstSeen } from './workoutRest';
import { workout as w } from './workout.tokens';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, pointerEvents: 'none' as const };
const c = w.sets;

type Lay = Readonly<{ widths: readonly number[]; lefts: readonly number[]; total: number; scrolls: boolean; grow: number }>;

/** Tickets widen with the text: the narrow ones nearly as much, the wide ones less, so two still stand side by side. */
function lay(sets: readonly SetItem[], currentId: string | null, width: number, fontScale: number): Lay {
  const extra = Math.max(0, fontScale - 1);
  const grow = 1 + extra * c.growWithText;
  const wide = 1 + extra * c.growWide;
  const natural = sets.map((set) => (set.id === currentId ? c.now * wide : set.kg === null ? (set.done ? c.doneWords : c.nextWords) * wide : (set.done ? c.done : c.next) * grow));
  const gaps = c.gap * (sets.length - 1);
  const fit = (width - gaps) / natural.reduce((sum, value) => sum + value, 0);
  const scrolls = fit < c.minFit;
  const widths = natural.map((value) => value * (scrolls ? 1 : Math.min(fit, c.maxFit)));
  const lefts = widths.map((_value, index) => widths.slice(0, index).reduce((sum, value) => sum + value + c.gap, 0));
  return { widths, lefts, total: widths.reduce((sum, value) => sum + value, gaps), scrolls, grow };
}

/** Glides a card to its new place when its neighbours change size, and brings forward the one whose turn it is. */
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
    if (before.left !== left) { shift.value = before.left - left; shift.value = withSpring(0, w.motion.glide); }
    if (before.now === now) return;
    lift.value = withSpring(now ? c.lift : 0, w.motion.settle);
    if (now) { size.value = w.motion.nowIn; size.value = withSpring(1, w.motion.settle); }
  }, [left, now, reduce, shift, size, lift]);
  const placed = useAnimatedStyle(() => ({ transform: [{ translateX: shift.value }, { translateY: lift.value }, { scale: size.value }] }));
  return <Animated.View style={[{ width }, now && s.front, placed]}>{children}</Animated.View>;
}

/** The tick a logged set gets. */
function Stamp({ fresh }: { fresh: boolean }) {
  const reduce = useReduceMotion();
  const p = useSharedValue(fresh && !reduce ? 0 : 1);
  useEffect(() => {
    if (fresh && !reduce) p.value = withSpring(1, w.motion.settle);
    // Plays once, when the set is logged.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const down = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value * 4), transform: [{ scale: c.stampFrom + (1 - c.stampFrom) * p.value }] }));
  return <Animated.View style={[s.stamp, down]}><Icon name="check" color={w.color.onStamp} /></Animated.View>;
}

/** The card gives a little as its tick lands. */
function Press({ on, children }: { on: boolean; children: ReactNode }) {
  const reduce = useReduceMotion();
  const was = useRef(on);
  const dip = useSharedValue(0);
  useEffect(() => {
    if (on && !was.current && !reduce) dip.value = withDelay(60, withSequence(withTiming(1, timingConfig(100, false)), withSpring(0, w.motion.settle)));
    was.current = on;
  }, [on, reduce, dip]);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: 1 - dip.value * c.press }] }));
  return <Animated.View style={pressed}>{children}</Animated.View>;
}

/** What the coach changed about a set, against how this page first showed it. */
type Change = Readonly<{ swapped: boolean; kg: string | null; reps: number | null; badge: IconName }>;
const PLAIN: Change = { swapped: false, kg: null, reps: null, badge: 'repeat' };
function changeOf(set: SetItem, block: Block): Change {
  const was = firstSeen(set);
  if (set.move !== block.move || was.move !== set.move) return { ...PLAIN, swapped: true };
  if (was.kg === set.kg && was.reps === set.reps) return PLAIN;
  const less = was.kg === set.kg ? set.reps < was.reps : (set.kg ?? 0) < (was.kg ?? 0);
  return { swapped: false, badge: less ? 'chevrons-down' : 'chevrons-up', kg: was.kg === set.kg ? null : loadWords(was.kg), reps: was.reps === set.reps ? null : was.reps };
}

const Was = ({ children }: { children: string }) => <T role="meta" tone="secondary" style={s.was}>{children}</T>;

function Ticket({ set, number, now, change, fresh, height, grow, roomy }: {
  set: SetItem; number: number; now: boolean; change: Change; fresh: boolean; height: number; grow: number; roomy: boolean;
}) {
  const { swapped, kg: oldKg, reps: oldReps } = change;
  const changed = swapped || oldKg !== null || oldReps !== null;
  const move = MOVES[set.move];
  const label = `Set ${number}, ${move.name}${swapped ? ', swapped by your coach' : ''}, ${set.reps} reps${oldReps !== null ? ` instead of ${oldReps}` : ''}, ${loadWords(set.kg)}${oldKg !== null ? ` instead of ${oldKg}` : ''}, ${set.done ? 'done' : now ? 'next to do' : 'to do'}`;
  return (
    <View accessible accessibilityLabel={label} style={[s.ticket, now ? s.now : set.done ? s.done : s.next, changed && s.changed, now && changed && s.nowChanged, { minHeight: height }]}>
      <View style={now ? s.label : null}><T role={now ? 'bodyStrong' : 'meta'} tone={now ? 'ink' : 'secondary'} style={s.centre}>Set {number}</T></View>
      {set.done ? <Stamp fresh={fresh} /> : swapped ? <HeldFigure movement={move.movement} size={c.figure * grow} style={s.drawn} /> : null}
      {swapped ? <T role="meta" style={[s.centre, s.strong]}>{move.name}</T> : null}
      {set.done || swapped ? <T role="meta" style={s.centre}>{set.reps} reps</T> : (
        <View style={s.reps}>
          {oldReps !== null ? <Was>{`${oldReps}`}</Was> : null}
          <T role={!now ? 'sectionTitle' : roomy ? 'pageTitle' : 'exerciseTitle'} style={s.centre}>{set.reps}</T>
          <T role={now && roomy ? 'body' : 'meta'} style={s.centre}>reps</T>
        </View>
      )}
      {set.done && swapped ? null : oldKg !== null ? (
        <View style={s.reps}>
          <Was>{oldKg}</Was>
          <T role={set.done ? 'meta' : 'bodyStrong'} style={s.centre}>{loadWords(set.kg)}</T>
        </View>
      ) : <T role={now && roomy && !swapped ? 'bodyStrong' : 'meta'} style={[s.centre, now && !swapped && s.strong]}>{loadWords(set.kg)}</T>}
    </View>
  );
}

export function SetRow({ block, currentId, freshId, width }: { block: Block; currentId: string | null; freshId: string | null; width: number }) {
  const { fontScale, gutter, height: tall, compact, large } = useFlowEnv();
  const roomy = tall >= w.roomyFrom && !compact && !large;
  const scroller = useRef<ScrollView>(null);
  const reduce = useReduceMotion();
  const plan = lay(block.sets, currentId, width, fontScale);
  const { grow } = plan;
  const at = Math.max(0, block.sets.findIndex((set) => set.id === currentId));
  const { scrolls } = plan;
  // Shows as many of the coming sets as it can while the current one stays whole.
  const end = Math.max(0, plan.total - width);
  const { working, looking } = useStage();
  // The sets the coach is looking at come into view while it thinks, so the row is already still when its first
  // change arrives. They stay there until they are put back or the next set is up.
  const held = useRef<{ from: number; to: number; at: number } | null>(null);
  const watched = block.sets.flatMap((set, index) => (looking.includes(targets.set(set.id)) ? [index] : []));
  const changing = block.sets.findIndex((set) => targets.set(set.id) === working);
  if (watched.length) held.current = { from: watched[0], to: watched[watched.length - 1], at };
  const group = held.current;
  const right = (index: number) => plan.lefts[index] + plan.widths[index];
  const fits = (span: { from: number; to: number }) => right(span.to) - width <= plan.lefts[span.from] + gutter - c.gap;
  if (changing >= 0 && !(group && fits(group) && changing >= group.from && changing <= group.to)) held.current = { from: changing, to: changing, at };
  else if (group && !watched.length && changing < 0 && (group.at !== at || block.sets.slice(group.from, group.to + 1).every((set) => changeOf(set, block) === PLAIN))) held.current = null;
  const lead = held.current ?? { from: at, to: at };
  const left = plan.lefts[lead.from];
  const start = end <= left ? end : Math.max(0, left - c.peek, fits(lead) ? right(lead.to) - width : 0);
  useEffect(() => { if (scrolls) scroller.current?.scrollTo({ x: start, animated: !reduce }); }, [scrolls, start, reduce]);
  const row = (
    <View style={s.row}>
      {block.sets.map((set, index) => {
        const now = set.id === currentId;
        const change = changeOf(set, block);
        const height = (now ? c.heightNow : set.done ? c.heightDone : c.heightNext) * grow * (roomy ? c.roomy : 1);
        return (
          <Deal key={set.id} index={index}>
            <Place left={plan.lefts[index]} width={plan.widths[index]} now={now}>
              <Target id={targets.set(set.id)} radius={c.radius}>
                <Press on={set.done}>
                    <Turn face={`${set.move}|${set.reps}|${set.kg}`}>
                      <Ticket set={set} number={index + 1} now={now} change={change} fresh={set.id === freshId} height={height} grow={grow} roomy={roomy} />
                      {change === PLAIN ? null : <View style={s.badge} {...hidden}><Icon name={change.badge} size="inline" color={w.color.onBadge} /></View>}
                    </Turn>
                  </Press>
              </Target>
            </Place>
          </Deal>
        );
      })}
    </View>
  );
  if (!scrolls) return row;
  return (
    <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -gutter, marginTop: -c.roomTop, marginBottom: -c.roomBottom }}
      contentContainerStyle={[s.strip, { paddingHorizontal: gutter }]}>
      {row}
    </ScrollView>
  );
}


const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: c.gap },
  strip: { paddingTop: c.roomTop, paddingBottom: c.roomBottom },
  front: { zIndex: 1 },
  ticket: { alignItems: 'center', justifyContent: 'center', gap: w.gap.tiny, paddingHorizontal: c.padX, paddingVertical: c.padY, borderRadius: c.radius, borderCurve: 'continuous' },
  label: { minHeight: c.label, justifyContent: 'center', paddingHorizontal: c.labelX, borderRadius: w.capsule, backgroundColor: w.color.now },
  done: { backgroundColor: w.color.cardDone },
  next: { backgroundColor: w.color.cardNext, boxShadow: w.shadow.card },
  now: { backgroundColor: w.color.cardNow, boxShadow: w.shadow.now },
  changed: { backgroundColor: w.color.cardChanged, boxShadow: w.shadow.card },
  nowChanged: { boxShadow: `${w.shadow.warm}, ${w.shadow.now}` },
  centre: { textAlign: 'center' },
  strong: lettering.strong,
  was: { textAlign: 'center', textDecorationLine: 'line-through' },
  reps: { alignItems: 'center' },
  stamp: { width: c.stamp, height: c.stamp, borderRadius: w.capsule, alignItems: 'center', justifyContent: 'center', backgroundColor: w.color.stamp },
  drawn: { marginTop: c.figureTop, marginBottom: c.figureBottom },
  badge: { position: 'absolute', top: c.badgeTop, right: c.badgeRight, width: c.badge, height: c.badge, borderRadius: w.capsule, alignItems: 'center', justifyContent: 'center', backgroundColor: w.color.badge, borderWidth: w.journey.edge, borderColor: w.color.badgeEdge },
});
