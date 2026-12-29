// Pieces Today and Plan share: a page laid out so that everything under a change glides to its new place, one day in
// words, and the small bars that stand for sets.
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useReduceMotion } from '../../../shared/motionProvider';
import type { PlanDay, SetItem } from '../model';
import { hidden, MainAction } from '../ui';
import { today } from './today.tokens';

export const SeatAction = MainAction;

/** The state of a day in words, for labels. */
export const dayWords = (day: PlanDay, done = day.done) =>
  `${day.today ? 'Today, ' : ''}${day.long} ${day.date}: ${day.item ? `${day.item.title}, ${done ? 'done' : `${day.item.minutes} minutes`}` : 'free day'}`;

/* ---------------- a page that glides ---------------- */

/** `lift` travels over the others. `faint` lets go of its words while it is further than this from its place, so two never cross in the same spot. */
export type StackItem = Readonly<{ id: string; before?: number; lift?: boolean; faint?: number; node: ReactNode }>;

/**
 * Lays its items one under another. When one of them grows, shrinks, joins, leaves or changes places, the others glide
 * to where they now belong. Until every height is known it is a plain column, so the first frame is already right.
 */
export function Stack({ items }: { items: readonly StackItem[] }) {
  const [tall, setTall] = useState<Readonly<Record<string, number>>>({});
  const measure = useCallback((id: string, height: number) => setTall((now) => (Math.abs((now[id] ?? -1) - height) < 0.5 ? now : { ...now, [id]: height })), []);
  const placed = useRef(false);
  if (items.every((item) => tall[item.id] !== undefined)) placed.current = true;
  let y = 0;
  const slots = items.map((item, index) => {
    const at = y + (index ? item.before ?? 0 : 0);
    y = at + (tall[item.id] ?? 0);
    return at;
  });
  return (
    <View style={placed.current ? { height: y } : null}>
      {items.map((item, index) => (
        <Slot key={item.id} id={item.id} y={slots[index]} before={index ? item.before ?? 0 : 0} placed={placed.current} lift={!!item.lift} faint={item.faint} onMeasure={measure}>{item.node}</Slot>
      ))}
    </View>
  );
}

function Slot({ id, y, before, placed, lift, faint, onMeasure, children }: {
  id: string; y: number; before: number; placed: boolean; lift: boolean; faint?: number; onMeasure: (id: string, height: number) => void; children: ReactNode;
}) {
  const reduce = useReduceMotion();
  const at = useSharedValue(placed ? y : 0);
  const goal = useSharedValue(placed ? y : 0);
  const was = useRef(placed);
  useLayoutEffect(() => {
    if (!placed) return;
    goal.value = y;
    at.value = was.current && !reduce ? withSpring(y, today.motion.soft) : y;
    was.current = true;
  }, [y, placed, reduce, at, goal]);
  const moving = useAnimatedStyle(() => ({
    opacity: faint === undefined ? 1 : 1 - Math.min(1, Math.max(0, Math.abs(goal.value - at.value) - faint) / today.motion.faintOver),
    transform: [{ translateY: at.value }],
  }));
  return (
    <Animated.View onLayout={(event) => onMeasure(id, event.nativeEvent.layout.height)} style={[placed ? s.slot : { marginTop: before }, lift ? s.lift : null, moving]}>
      {children}
    </Animated.View>
  );
}

/* ---------------- sets ---------------- */

/** One bar a set: filled when it is done, warm for the one you are on. */
export function SetBars({ sets, now, all }: { sets: readonly SetItem[]; now?: string | null; all?: boolean }) {
  return (
    <View style={s.bars} {...hidden}>
      {sets.map((item) => <View key={item.id} style={[s.bar, item.done || all ? s.barDone : item.id === now ? s.barNow : null]} />)}
    </View>
  );
}

const s = StyleSheet.create({
  slot: { position: 'absolute', left: 0, right: 0, top: 0 },
  lift: { zIndex: 1 },
  bars: { flexDirection: 'row', gap: today.sets.gap },
  bar: { flex: 1, maxWidth: today.sets.most, height: today.sets.height, borderRadius: today.sets.radius, backgroundColor: today.sets.wait },
  barDone: { backgroundColor: today.sets.done },
  barNow: { backgroundColor: today.sets.now },
});
