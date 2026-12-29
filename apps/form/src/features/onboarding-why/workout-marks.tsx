// Where you are: a larger mark for each exercise, small steps for its sets. Filled is done, a ring is where you are, dim is
// still to come. Tap an exercise to go there, back or forward.
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { variant } from './model';
import { P, W } from './plan-tokens';
import { size as Z, space as S } from './tokens';
import { useUi } from './ui';
import type { Spot, WorkItem } from './workout-logic';
import { K } from './workout-tokens';

export function Marks({ work, at, onGo }: { work: readonly WorkItem[]; at: Spot; onGo: (i: number) => void }) {
  const { c } = useUi(), { width } = useWindowDimensions(), room = (width - EDGE * 2) / work.length - S.xs - S.s, sets = Math.max(...work.map((x) => x.sets.length));
  const taken = (big: number, small: number, now: number) => big + now + small * (sets - 1), tight = room - taken(K.big, K.set, K.now) < sets * K.gapLeast;
  const big = tight ? K.bigTight : K.big, small = tight ? K.setTight : K.set, now = tight ? K.nowTight : K.now, gap = Math.max(S.hair, Math.min(S.s, (room - taken(big, small, now)) / sets));
  return (
    <View style={s.row} accessibilityLabel="Exercises in this workout">
      {work.map((x, i) => {
        const here = i === at.i, n = x.sets.filter((y) => y.done).length, done = n === x.sets.length;
        return (
          <Pressable key={x.pattern} testID={`why-mark-${i}`} accessibilityRole="button" accessibilityState={{ selected: here }} accessibilityLabel={`${variant(x.variant).name}, ${n} of ${x.sets.length} sets done${here ? `, now set ${at.s + 1}` : ''}`} onPress={() => onGo(i)} style={({ pressed }) => [s.item, { gap }, pressed && s.pressed]}>
            <View style={[round(big), s.ring, here && s.here, { borderColor: here || done ? c.light : c.fieldTrack, backgroundColor: done ? c.light : c.clear }]} />
            {x.sets.map((y, k) => { const mine = here && k === at.s; return <View key={k} style={[round(mine ? now : small), mine && s.ring, { borderColor: c.light, backgroundColor: y.done ? c.light : mine ? c.clear : c.fieldTrack }]} />; })}
          </Pressable>
        );
      })}
    </View>
  );
}
const EDGE = Z.gutter - S.xs, round = (d: number) => ({ width: d, height: d, borderRadius: d / 2 });
const s = StyleSheet.create({
  row: { flexDirection: 'row', paddingHorizontal: EDGE, height: W.marks, alignItems: 'center' }, item: { flex: 1, minHeight: W.marks, flexDirection: 'row', alignItems: 'center', paddingLeft: S.xs }, pressed: { opacity: P.dim },
  ring: { borderWidth: Z.stroke }, here: { transform: [{ scale: K.hereScale }] },
});
