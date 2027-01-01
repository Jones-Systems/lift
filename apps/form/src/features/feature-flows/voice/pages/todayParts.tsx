// Pieces Today and Plan share: a page laid out so that everything under a change glides to its new place, one day in
// words, and the small bars that stand for sets.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { DISPLAY_ROLES, typeStyles, type TypeRole } from '../../../../variants/a/theme';
import { useReduceMotion } from '../../../shared/motionProvider';
import { useFlowEnv } from '../../kit';
import { useStage } from '../contract';
import type { PlanDay, SetItem, TargetId } from '../model';
import { hidden, Say, useCapped, type SayProps } from '../ui';
import type { Entry } from './planData';
import { today } from './today.tokens';

/** The state of a day in words, for labels. */
export const dayWords = (day: PlanDay, entry: Entry | null) =>
  `${day.today ? 'Today, ' : ''}${day.long} ${day.date}: ${entry ? `${entry.title}, ${entry.part ? `part done, ${entry.part.done} of ${entry.part.total} sets` : entry.done ? 'done' : `${entry.minutes} minutes`}` : 'free day'}`;

/* ---------------- a page that glides ---------------- */

/** A higher `level` travels over the others. A `faint` item that changes places with another lets go of its words while they cross. One that `yields` lets go while it is being pushed down, so it never lies over what grew above it. */
export type StackItem = Readonly<{ id: string; before?: number; level?: 0 | 1 | 2; faint?: boolean; yields?: boolean; node: ReactNode }>;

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
        <Slot key={item.id} id={item.id} y={slots[index]} before={index ? item.before ?? 0 : 0} order={index} placed={placed.current} level={item.level ?? 0} faint={!!item.faint} yields={!!item.yields} onMeasure={measure}>{item.node}</Slot>
      ))}
    </View>
  );
}

/** How far something is past `from`, as a share of `over`. */
const share = (value: number, from: number, over: number) => { 'worklet'; return Math.min(1, Math.max(0, value - from) / over); };

function Slot({ id, y, order, before, placed, level, faint, yields, onMeasure, children }: {
  id: string; y: number; order: number; before: number; placed: boolean; level: 0 | 1 | 2; faint: boolean; yields: boolean; onMeasure: (id: string, height: number) => void; children: ReactNode;
}) {
  const reduce = useReduceMotion();
  const at = useSharedValue(placed ? y : 0);
  const goal = useSharedValue(placed ? y : 0);
  /** 1 while it changes places with another item. */
  const crossing = useSharedValue(0);
  const was = useRef(placed);
  const place = useRef(order);
  useLayoutEffect(() => {
    if (!placed) return;
    if (place.current !== order) crossing.value = 1;
    else if (Math.abs(at.value - goal.value) < 1) crossing.value = 0;
    place.current = order;
    goal.value = y;
    at.value = was.current && !reduce ? withSpring(y, today.motion.soft) : y;
    was.current = true;
  }, [y, order, placed, reduce, at, goal, crossing]);
  const moving = useAnimatedStyle(() => ({
    opacity: faint ? 1 - crossing.value * share(Math.abs(goal.value - at.value), today.motion.faintFrom, today.motion.faintOver) : yields ? 1 - share(goal.value - at.value, today.motion.yieldFrom, today.motion.yieldOver) : 1,
    transform: [{ translateY: at.value }],
  }));
  return (
    <Animated.View onLayout={(event) => onMeasure(id, event.nativeEvent.layout.height)} style={[placed ? s.slot : { marginTop: before }, LEVELS[level], moving]}>
      {children}
    </Animated.View>
  );
}

/** Brings something that has just opened into view, once it has stopped gliding. */
export function useRevealOnce(id: TargetId, node: RefObject<View | null>) {
  const { reveal } = useStage();
  const show = useRef(reveal);
  show.current = reveal;
  useEffect(() => {
    const { first, every, tries } = today.reveal;
    let gone = false;
    let left: number = tries;
    let last: number | null = null;
    let timer = setTimeout(look, first);
    function look() {
      left -= 1;
      node.current?.measureInWindow?.((_x, y) => {
        if (gone) return;
        if (left <= 0 || (last !== null && Math.abs(y - last) < 1)) { show.current(id); return; }
        last = y;
        timer = setTimeout(look, every);
      });
    }
    return () => { gone = true; clearTimeout(timer); };
  }, [id, node]);
}

/* ---------------- names ---------------- */

/** The widest word of a name, in ems, before it has been measured. */
export const guessEm = (name: string) => Math.max(...name.split(' ').map((word) => word.length)) * today.names.em;

/**
 * An exercise's name, or a short line about it. It wraps between words and never inside one: where the longest word is wider than the room there
 * is, the letters get just small enough to hold it. `onEm` tells a layout how wide that word is.
 */
export function MoveName({ name, role, tone, style, onEm }: { name: string; role: TypeRole; tone?: SayProps['tone']; style?: StyleProp<TextStyle>; onEm?: (em: number) => void }) {
  const { emulated } = useFlowEnv();
  const { fontSize, lineHeight } = useCapped(role, DISPLAY_ROLES.includes(role) ? undefined : Infinity);
  const [room, setRoom] = useState(0);
  const [need, setNeed] = useState(0);
  const fit = room && need > room ? (room / need) * today.names.spare : 1;
  const base = typeStyles[role];
  // The system scales native text itself, so there the size is given before scaling.
  const size = emulated ? { fontSize: fontSize * fit, lineHeight: lineHeight * fit } : { fontSize: (base.fontSize ?? 0) * fit, lineHeight: (base.lineHeight ?? 0) * fit };
  return (
    <View onLayout={(event) => setRoom(event.nativeEvent.layout.width)}>
      <Say role={role} tone={tone} style={[style, fit < 1 ? size : null]}>{name}</Say>
      <View style={s.ruler} pointerEvents="none" aria-hidden {...hidden}>
        <View style={s.rulerRoom}>
          <View style={s.rulerWords} onLayout={(event) => { const wide = Math.ceil(event.nativeEvent.layout.width); setNeed(wide); if (wide) onEm?.(wide / fontSize); }}>
            {name.split(' ').map((word) => <Say key={word} role={role} numberOfLines={1} style={style}>{word}</Say>)}
          </View>
        </View>
      </View>
    </View>
  );
}

/* ---------------- sets ---------------- */

/** A workout that was started and stopped early: a mark filled as far as it got. */
export const PartMark = ({ share, onLight }: { share: number; onLight?: boolean }) => (
  <View style={[s.part, onLight && s.partLight]} {...hidden}><View style={[s.partFill, onLight && s.partFillLight, { width: `${Math.max(today.part.least, share) * 100}%` }]} /></View>
);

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
  over: { zIndex: 1 },
  top: { zIndex: 2 },
  part: { width: today.part.width, height: today.part.height, borderRadius: today.part.height, overflow: 'hidden', backgroundColor: today.part.track },
  partLight: { backgroundColor: today.part.trackOnChosen },
  partFill: { height: '100%', borderRadius: today.part.height, backgroundColor: today.part.fill },
  partFillLight: { backgroundColor: today.part.fillOnChosen },
  ruler: { position: 'absolute', left: 0, top: 0, width: 0, height: 0, overflow: 'hidden' },
  rulerRoom: { width: today.names.ruler },
  rulerWords: { alignSelf: 'flex-start' },
  bars: { flexDirection: 'row', gap: today.sets.gap },
  bar: { flex: 1, maxWidth: today.sets.most, height: today.sets.height, borderRadius: today.sets.radius, backgroundColor: today.sets.wait },
  barDone: { backgroundColor: today.sets.done },
  barNow: { backgroundColor: today.sets.now },
});
const LEVELS = [null, s.over, s.top] as const;
