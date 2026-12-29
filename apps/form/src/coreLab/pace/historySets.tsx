import { StyleSheet, View } from 'react-native';
import { h } from './history.tokens';
import { setsByMove } from './historyData';
import { laneFor, p, Txt } from './kit';
import { library, plural, weightWord, type PaceMove, type PaceSession } from './model';
import { MoveThumb } from './Still';

type Set = PaceSession['entries'][number];
/** "8, 8 and 10 reps, bodyweight", or each set with its own weight when they differ. */
export function setsWord(sets: readonly Set[], unit: 'lb' | 'kg') {
  const join = (words: (string | number)[]) => words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : `${words[0]}`;
  const same = sets.every(set => set.kg === sets[0].kg);
  if (!same) return join(sets.map((set, i) => `${i ? set.reps : plural(set.reps, 'rep')} with ${weightWord(set.kg, unit)}`));
  const reps = sets.every(set => set.reps === sets[0].reps) && sets.length > 1 ? `${plural(sets.length, 'set')} of ${plural(sets[0].reps, 'rep')}`
    : sets.length > 1 ? `${join(sets.map(set => set.reps))} reps` : plural(sets[0].reps, 'rep');
  return sets[0].kg > 0 ? `${reps} with ${weightWord(sets[0].kg, unit)}` : `${reps}, bodyweight`;
}

/** What was really done in one saved workout: every exercise with its sets. */
export function SetsDone({ item, unit }: { item: PaceSession; unit: 'lb' | 'kg' }) {
  return (
    <View style={s.list}>
      {setsByMove(item).map(group => {
        const move = item.plan.moves.find(one => one.id === group.id) as PaceMove | undefined;
        const movement = move?.movement ?? library[group.id]?.movement;
        return (
          <View key={group.id} style={s.row}>
            {movement && <MoveThumb movement={movement} goblet={group.id === 'goblet'} empty={group.sets.every(set => set.kg <= 0)} size={h.thumb} />}
            <View style={s.words}>
              <View style={s.name}>
                <Txt role="strong">{group.name}</Txt>
                <View style={[s.dot, { backgroundColor: laneFor(move ?? { id: group.id }).fill }]} />
              </View>
              <Txt role="detail" color={p.theme.muted}>{setsWord(group.sets, unit)}</Txt>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  list: { gap: p.space.s },
  row: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: h.move },
  words: { flex: 1 },
  name: { flexDirection: 'row', alignItems: 'center', gap: p.space.s },
  dot: { width: p.size.dot, height: p.size.dot, borderRadius: p.size.dot / 2 },
});
