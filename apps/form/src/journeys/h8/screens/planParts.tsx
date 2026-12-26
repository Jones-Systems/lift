import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, cancelAnimation, runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useApp, useTheme } from '../app';
import { history, loadText, moves, workouts, type MoveId, type PlannedMove, type PlannedSet, type Workout } from '../data/sample';
import type { State } from '../data/state';
import { Figure } from '../parts/Figure';
import { gradient } from '../parts/paint';
import { Button, Sheet, T, Tap } from '../parts/ui';
import { base } from '../theme.tokens';
import { plan as s } from './plan.tokens';

const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
/** "Three sets", "One movement". */
export const count = (n: number, one: string, many = one + 's') => (words[n] ?? String(n)) + ' ' + (n === 1 ? one : many);
export const listOf = (items: readonly string[]) => items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
/** The short form of a movement: "3 sets of 10, 10, 8 · 35 to 40 lb". */
export function shortForm({ move, sets }: PlannedMove) {
  const reps = sets.map(x => x.reps), loads = sets.map(x => x.load), low = Math.min(...loads), high = Math.max(...loads);
  const same = reps.every(r => r === reps[0]);
  const load = !high ? 'bodyweight' : low === high ? loadText(move, high) : loadText(move, low).replace(' lb', '') + ' to ' + (moves[move].pair ? high / 2 : high) + ' lb';
  // The weight stays in one piece when the line has to break.
  return sets.length + (sets.length === 1 ? ' set of ' : ' sets of ') + (same ? reps[0] : reps.join(', ')) + ' · ' + load.replaceAll(' ', '\u00A0');
}
/** Weights for a movement new to a workout: what was used last time, or a gentle usual one. */
export function usualSets(move: MoveId, like: readonly PlannedSet[]): PlannedSet[] {
  const last = history.find(e => e.sets?.[move])?.sets?.[move] ?? Object.values(workouts).flatMap(w => w.moves).find(m => m.move === move)?.sets ?? [];
  return like.map((x, i) => ({ reps: x.reps, load: last.length ? Math.min(...last.slice(0, i + 1).map(l => l.load)) : 0 }));
}
/** What could take a movement's place: its own close neighbours first, and never one already in the workout. */
export function alternatives(move: MoveId, workout: Workout): { near: MoveId[]; other: MoveId[] } {
  const there = new Set(workout.moves.map(m => m.move)), free = (id: MoveId) => id !== move && !there.has(id);
  const near = moves[move].swaps.filter(free);
  return { near, other: (Object.keys(moves) as MoveId[]).filter(id => free(id) && !near.includes(id)) };
}
export const workoutOf = (state: State, id: string | undefined) => state.plan[id ?? 'full'] ?? state.plan.full;

/** One leaf stands for one set, the same leaf the workout's ornament is made of. */
export function Leaf({ color, filled, width = 44 }: { color: string; filled?: boolean; width?: number }) {
  return <Svg width={width} height={width * 0.32} viewBox="0 0 50 16" aria-hidden>
    <Path d="M2 8C13 -1 34 -0.6 48 8C34 16.6 13 17 2 8Z" fill={filled ? color : 'none'} stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
    <Path d="M2 8H36" stroke={filled ? '#FFFFFF88' : color} strokeWidth={1.3} strokeLinecap="round" />
  </Svg>;
}
/** Sets side by side: repetitions large, the weight beneath, and a leaf. */
export function Sets({ move, sets, picked, onPick, onDeep, children }: {
  move: MoveId; sets: readonly PlannedSet[]; picked?: number; onPick?: (set: number) => void; onDeep?: boolean; children?: ReactNode;
}) {
  const { c, shape } = useTheme();
  const ink = onDeep ? c.onDeep : c.ink, soft = onDeep ? c.onDeepSoft : c.soft, leaf = onDeep ? c.onDeepAccent : c.chart2;
  return <View style={s.sets}>{sets.map((x, i) => {
    const name = 'Set ' + (i + 1) + ', ' + x.reps + ' repetitions, ' + loadText(move, x.load);
    const inside = <>
      <T role="figure" color={ink}>{x.reps}<T role="note" color={soft}>{' reps'}</T></T>
      <T role="note" color={soft}>{loadText(move, x.load)}</T>
      <Leaf color={leaf} filled={picked === i} />
    </>;
    return onPick
      ? <Tap key={i} style={[s.set, s.setPick, shape.small, { backgroundColor: picked === i ? c.accentWash : 'transparent' }]} label={name} selected={picked === i} onPress={() => onPick(i)}>{inside}</Tap>
      : <View key={i} accessible accessibilityLabel={name} style={s.set}>{inside}</View>;
  })}{children}</View>;
}

/**
 * Opens in place like a folded page: the paper swings down from its top edge while the
 * room for it grows. What is inside can be used from the first frame.
 */
export function Unfold({ open, children }: { open: boolean; children: ReactNode }) {
  const { calm } = useApp();
  const { composed, motion } = useTheme();
  const [here, put] = useState(open);
  const tall = useSharedValue(0), v = useSharedValue(open ? 1 : 0);
  const settled = useRef(open);
  useEffect(() => { if (open) put(true); }, [open]);
  useEffect(() => {
    if (!here || settled.current === open) return undefined;
    settled.current = open;
    const done = (finished?: boolean) => { 'worklet'; if (finished && !open) runOnJS(put)(false); };
    if (calm) v.value = withTiming(open ? 1 : 0, { duration: 1 }, done);
    else if (composed || !open) v.value = withTiming(open ? 1 : 0, { duration: open ? motion.settle : motion.settle * 0.72, easing: Easing.bezier(...motion.curve), reduceMotion: ReduceMotion.Never }, done);
    else v.value = withSpring(1, { stiffness: 190, damping: 21, reduceMotion: ReduceMotion.Never }, done);
    return () => cancelAnimation(v);
  }, [open, here, calm, composed, motion, v]);
  const room = useAnimatedStyle(() => ({ height: Math.max(0, tall.value * v.value) }));
  const paper = useAnimatedStyle(() => ({ transform: [{ perspective: 900 }, { rotateX: -78 * (1 - Math.min(1, v.value)) + 'deg' }] }));
  const shade = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - v.value) }));
  if (!here && !open) return null;
  return <Reanimated.View style={[base.clip, room]} pointerEvents={open ? 'auto' : 'none'}>
    <Reanimated.View onLayout={e => { tall.value = e.nativeEvent.layout.height; }} style={[{ position: 'absolute', left: 0, right: 0, top: 0, transformOrigin: 'center top' }, paper]}>
      {children}
      <Reanimated.View style={[base.cover, { pointerEvents: 'none' }, gradient('linear-gradient(180deg, #2B1D1300 0%, #2B1D1344 100%)'), shade]} />
    </Reanimated.View>
  </Reanimated.View>;
}

/** Shows what could take a movement's place. Composed asks once, in plain words, before it changes anything. */
export function SwapSheet({ workout, index, onClose, onSwap }: { workout: Workout; index: number; onClose: () => void; onSwap: (to: MoveId) => void }) {
  const { composed, c } = useTheme();
  const { settings } = useApp().state;
  const [chosen, choose] = useState<MoveId | null>(null);
  const item = workout.moves[index], from = moves[item.move], { near, other } = alternatives(item.move, workout);
  const pick = (to: MoveId) => composed ? choose(to) : onSwap(to);
  if (chosen) {
    const to = moves[chosen], sets = usualSets(chosen, item.sets);
    return <Sheet title={'Swap for the ' + to.name.toLowerCase() + '?'} onClose={onClose}>
      <View style={s.sheetGap}>
        {settings.figure.shown && <View style={s.pairRow}>
          <View style={s.pairSide}><Figure move={from.id} size={132} still edge={c.raised} /><T role="note" tone="soft" center>{from.name}</T></View>
          <View style={s.pairSide}><Figure move={to.id} size={132} edge={c.raised} /><T role="note" center>{to.name}</T></View>
        </View>}
        <T>{'It takes the place of the ' + from.name.toLowerCase() + ' in ' + workout.name + '. You keep ' + count(sets.length, 'set').toLowerCase()
          + (sets[0].load ? ', starting at ' + loadText(chosen, sets[0].load) + '.' : ', at bodyweight.') + ' You can swap back at any time.'}</T>
        <Button label={'Swap for the ' + to.name.toLowerCase()} onPress={() => onSwap(chosen)} testID="swap-yes" />
        <Button kind="quiet" label={'Keep the ' + from.name.toLowerCase()} onPress={onClose} />
      </View>
    </Sheet>;
  }
  const group = (title: string, ids: MoveId[]) => ids.length > 0 && <View>
    <T role="note" tone="soft">{title}</T>
    {ids.map(id => <Tap key={id} label={'Swap for ' + moves[id].name} onPress={() => pick(id)} style={s.choice} testID={'swap-' + id}>
      {settings.figure.shown && <Figure move={id} size={92} still edge={c.raised} />}
      <View style={s.choiceWords}><T role="subheading">{moves[id].name}</T><T role="note" tone="soft">{moves[id].focus + (moves[id].bodyweight ? '. Bodyweight.' : '. ' + moves[id].equipment + '.')}</T></View>
    </Tap>)}
  </View>;
  return <Sheet title={'Instead of the ' + from.name.toLowerCase()} onClose={onClose}>
    <View style={s.sheetGap}>{group('For the same muscles', near)}{group(near.length ? 'Something else' : 'These are not in the workout yet', other)}</View>
  </Sheet>;
}
