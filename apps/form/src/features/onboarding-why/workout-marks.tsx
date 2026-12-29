// Where you are: a larger mark for each exercise, small steps for its sets. Tap one to go there, back or forward.
import { Pressable, StyleSheet, View } from 'react-native';
import { variant } from './model';
import { P, W } from './plan-tokens';
import { size as Z, space as S } from './tokens';
import { useUi } from './ui';
import type { Spot, WorkItem } from './workout-logic';

export function Marks({ work, at, onGo }: { work: readonly WorkItem[]; at: Spot; onGo: (i: number) => void }) {
  const { c } = useUi();
  return (
    <View style={s.row} accessibilityLabel="Exercises in this workout">
      {work.map((x, i) => {
        const here = i === at.i, done = x.sets.every((y) => y.done), n = x.sets.filter((y) => y.done).length;
        return (
          <Pressable key={x.pattern} testID={`why-mark-${i}`} accessibilityRole="button" accessibilityState={{ selected: here }} accessibilityLabel={`${variant(x.variant).name}, ${n} of ${x.sets.length} sets done`} onPress={() => onGo(i)} style={({ pressed }) => [s.item, pressed && s.pressed]}>
            <View style={[s.big, here && s.here, { borderColor: here || done ? c.light : c.fieldTrack, backgroundColor: done ? c.light : 'transparent' }]} />
            {x.sets.map((y, k) => <View key={k} style={[s.small, { backgroundColor: y.done ? c.light : c.fieldTrack }, here && k === at.s && !y.done && { backgroundColor: c.onField }]} />)}
          </Pressable>
        );
      })}
    </View>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', paddingHorizontal: Z.gutter - S.xs, height: W.marks, alignItems: 'center' }, item: { flex: 1, minHeight: W.marks, flexDirection: 'row', alignItems: 'center', gap: S.xs + S.hair, paddingLeft: S.xs }, pressed: { opacity: P.dim },
  big: { width: W.markBig, height: W.markBig, borderRadius: W.markBig / 2, borderWidth: Z.stroke }, here: { transform: [{ scale: 1.25 }] }, small: { width: W.markSmall, height: W.markSmall, borderRadius: W.markSmall / 2 },
});
