import { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { Icon } from '../../../../features/shared/icons';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import type { Entry, Move, Profile } from '../../../contract';
import { countOf, loadText, setLabel, targetsOf } from '../model';
import { settle } from '../motion';
import { theme, Txt, useLarge } from '../ui';
import { d, light, w } from './tokens';

export type SetState = 'done' | 'now' | 'next';

/** One movement's sets, side by side: what was lifted, the one waiting now, and what comes after. */
export function SetTiles({ move, entries, unit, live, draft }: {
  move: Move; entries: readonly Entry[]; unit: Profile['unit'];
  /** True while this movement is the one being logged, so one tile is marked as now. */
  live: boolean; draft?: Entry;
}) {
  const large = useLarge();
  const done = entries.filter(entry => entry.moveId === move.id);
  const sets = targetsOf(move).map((target, i) => {
    const state: SetState = i < done.length ? 'done' : live && i === done.length ? 'now' : 'next';
    return { state, reps: done[i]?.reps ?? target.reps, kg: done[i]?.kg ?? target.kg };
  });
  const list = useRef<ScrollView>(null);
  const sideways = sets.length > 3 || large;
  const at = done.length;
  useEffect(() => { if (sideways) list.current?.scrollTo({ x: Math.max(0, at - 1) * (w.tile.width + d.gap.sm), animated: false }); }, [at, sideways]);
  const tiles = sets.map((set, i) => (
    <Tile key={i} index={i} state={set.state} label={setLabel(set.state === 'now' && draft ? draft : set, unit)}
      numbers={brief(set.state === 'now' && draft ? draft : set, unit)} fill={!sideways} />
  ));
  if (!sideways) return <View style={s.row}>{tiles}</View>;
  return <ScrollView ref={list} horizontal showsHorizontalScrollIndicator={false} style={s.scroll} contentContainerStyle={s.row}>{tiles}</ScrollView>;
}

/** `8 × 15 lb`, or `8 reps` when there is no weight. The spoken label always says bodyweight. */
export const brief = ({ reps, kg }: Pick<Entry, 'reps' | 'kg'>, unit: Profile['unit']) => kg ? `${reps} × ${loadText(kg, unit)}` : countOf(reps, 'rep');

function Tile({ index, state, numbers, label, fill }: { index: number; state: SetState; numbers: string; label: string; fill: boolean }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    up.value = reduced ? 1 : withDelay(index * 50, withSpring(1, settle));
    return () => cancelAnimation(up);
  }, [index, reduced, up]);
  const now = state === 'now';
  const lean = index % 2 ? 1 : -1;
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 9 }, { rotate: `${(1 - up.value) * 3 * lean}deg` }] }));
  return (
    <Animated.View accessible accessibilityLabel={`Set ${index + 1}, ${state === 'done' ? 'done' : now ? 'now' : 'to come'}, ${label}`}
      style={[s.tile, fill ? s.fill : { minWidth: w.tile.width }, state === 'done' ? s.done : now ? s.now : s.next, motion]}>
      <View style={s.head}>
        <Txt role={now ? 'strong' : 'small'} tone={state === 'next' ? 'muted' : 'ink'}>{`Set ${index + 1}`}</Txt>
        {state === 'done' && <Icon name="check" size={17} color={theme.action} />}
      </View>
      <Txt role="small" tone={state === 'next' ? 'muted' : 'ink'} center>{numbers}</Txt>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: d.gap.sm, paddingVertical: d.gap.xs },
  tile: { ...w.round.tile, minHeight: w.tile.height, alignItems: 'center', justifyContent: 'center', paddingHorizontal: d.gap.sm, paddingVertical: d.gap.xs, borderWidth: v3.stroke.outline },
  fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: d.gap.xs },
  done: { backgroundColor: light.butter, borderColor: light.sun },
  now: { backgroundColor: theme.card, borderColor: light.goldDeep, borderWidth: v3.stroke.focus },
  next: { backgroundColor: v3.color.transparent, borderColor: light.unlitEdge, borderStyle: 'dashed' },
});
