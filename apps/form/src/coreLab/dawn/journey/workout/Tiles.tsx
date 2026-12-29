import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Icon } from '../../../../features/shared/icons';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import type { Entry, Move, Profile } from '../../../contract';
import { countOf, loadText, setLabel } from '../model';
import { lift, Rise } from '../motion';
import { Txt, useGround, useLarge } from '../ui';
import { setsOf, type SetState } from './change';
import { d, w } from './tokens';

/** One exercise's sets, side by side: what was lifted, the one waiting now, and what comes after. */
export function SetTiles({ move, entries, unit, draft, just, on }: {
  move: Move; entries: readonly Entry[]; unit: Profile['unit'];
  /** The numbers in hand. They mark one set as now when they are for this exercise. */
  draft?: Entry;
  /** The set that was logged a moment ago. It fills and gets its tick. */ just?: number;
  /** The set being looked at, when it is not the one waiting now. */ on?: number;
}) {
  const large = useLarge();
  const sets = setsOf(move, entries, draft);
  const list = useRef<ScrollView>(null);
  const sideways = sets.length > 3 || large;
  const at = sets.filter(set => set.state === 'done').length;
  useEffect(() => { if (sideways) list.current?.scrollTo({ x: Math.max(0, at - 1) * (w.tile.width + d.gap.sm), animated: false }); }, [at, sideways]);
  // They slide in when an exercise begins. After that they stay where they are and only the light on them moves.
  const [arriving] = useState(at === 0);
  const tiles = sets.map((set, i) => {
    const tile = <Tile index={i} state={set.state} label={setLabel(set, unit)} numbers={brief(set, unit)} filling={i === just} lit={on === undefined ? set.state === 'now' : i === on} />;
    const style = sideways ? { minWidth: w.tile.width } : s.fill;
    return arriving ? <Rise key={i} index={i} from="side" style={style}>{tile}</Rise> : <View key={i} style={style}>{tile}</View>;
  });
  if (!sideways) return <View style={s.row}>{tiles}</View>;
  return <ScrollView ref={list} horizontal showsHorizontalScrollIndicator={false} style={s.scroll} contentContainerStyle={s.row}>{tiles}</ScrollView>;
}

/** `8 × 15 lb`, or `8 reps` when there is no weight. The spoken label always says bodyweight. */
export const brief = ({ reps, kg }: Pick<Entry, 'reps' | 'kg'>, unit: Profile['unit']) => kg ? `${reps} × ${loadText(kg, unit)}` : countOf(reps, 'rep');

function Tile({ index, state, numbers, label, filling, lit }: { index: number; state: SetState; numbers: string; label: string; filling: boolean; lit: boolean }) {
  const ground = useGround();
  const reduced = useReduceMotion();
  const full = useSharedValue(filling && !reduced ? 0 : 1);
  useEffect(() => {
    full.value = reduced ? 1 : withTiming(1, { duration: 520, easing: lift });
    return () => cancelAnimation(full);
  }, [full, reduced]);
  const fill = useAnimatedStyle(() => ({ width: `${full.value * 100}%` }));
  const tick = useAnimatedStyle(() => ({ transform: [{ scale: full.value }] }));
  const now = state === 'now';
  const tone = state === 'next' ? 'muted' : 'ink';
  return (
    <View accessible accessibilityLabel={`Set ${index + 1}, ${state === 'done' ? 'done' : now ? 'now' : 'to come'}, ${label}`}
      style={[s.tile, { backgroundColor: lit ? ground.panelOn : ground.panel }]}>
      {state === 'done' && <Animated.View style={[s.full, { backgroundColor: ground.done }, fill]} />}
      <View style={s.head}>
        <Txt role="small" tone={tone}>{`Set ${index + 1}`}</Txt>
        {state === 'done' && <Animated.View style={tick}><Icon name="check" size={16} color={ground.accent} /></Animated.View>}
      </View>
      <Txt role={state === 'next' ? 'body' : 'strong'} tone={tone}>{numbers}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: d.gap.xs },
  fill: { flex: 1 },
  full: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  tile: { overflow: 'hidden', borderRadius: d.round.md, minHeight: w.tile.height, justifyContent: 'center', paddingHorizontal: d.gap.md, paddingVertical: d.gap.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: d.gap.xs },
});
