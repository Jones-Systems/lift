import { StyleSheet, View } from 'react-native';
import type { Entry, Profile } from '../contract';
import { p, Txt, useLarge } from './kit';
import { plural, weightWord, type PaceMove } from './model';
import { MoveDisc } from './readyLanes';
import { r } from './recap.tokens';

const and = (words: readonly string[]) => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

/** "8, 8 and 10 reps, bodyweight", or "8 reps with 15 lb and 6 reps with 20 lb" when the weight changed. */
function doneWords(entries: readonly Entry[], unit: Profile['unit']) {
  if (entries.every(entry => entry.kg === entries[0].kg)) {
    const last = entries[entries.length - 1];
    const reps = plural(last.reps, 'rep');
    const words = entries.length > 1 && entries.every(entry => entry.reps === last.reps) ? `${entries.length} sets of ${reps}`
      : and(entries.map(entry => entry === last ? reps : String(entry.reps)));
    return `${words}, ${weightWord(last.kg, unit)}`;
  }
  return and(entries.map(entry => `${plural(entry.reps, 'rep')} ${entry.kg ? `with ${weightWord(entry.kg, unit)}` : 'without weight'}`));
}

/** What was done, one exercise after another, in plain words. */
export function SetList({ moves, entries, unit }: { moves: readonly PaceMove[]; entries: readonly Entry[]; unit: Profile['unit'] }) {
  const large = useLarge();
  return (
    <View style={s.list}>
      {moves.map(move => {
        const mine = entries.filter(entry => entry.moveId === move.id);
        return mine.length > 0 && (
          <View key={move.id} style={s.row}>
            {!large && <MoveDisc move={move} size={r.disc} />}
            <View style={s.words}>
              <Txt role="lead">{move.name}</Txt>
              <Txt role="detail" color={p.theme.muted}>{doneWords(mine, unit)}</Txt>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  list: { gap: p.space.ml, paddingTop: p.space.s },
  row: { flexDirection: 'row', alignItems: 'center', gap: p.space.m },
  words: { flex: 1 },
});
