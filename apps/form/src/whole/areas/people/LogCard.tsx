// What someone did, always as a log: each movement, each set, reps and weight.
import { useState } from 'react';
import { View } from 'react-native';
import { longDay, sayDay, shortDate } from '../../core/dates';
import { nameOf, plural } from '../../core/facts';
import type { DoneMove } from '../../core/types';
import { Button, SetLines, Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';

/** "Wednesday, Dec 30" */
const when = (date: string) => { const word = sayDay(date); return word.includes(',') ? word : `${word}, ${longDay(date)}, ${shortDate(date)}`; };
export function LogCard({ name, date, moves, first = 2, note, plain }: { name: string; date: string; moves: readonly DoneMove[]; /** How many movements show before "Show all". */ first?: number; note?: string; /** Inside something that already has an edge. */ plain?: boolean }) {
  const styles = useStyles(), [all, setAll] = useState(false), more = moves.length - first, shown = all || more <= 0 ? moves : moves.slice(0, first), one = moves.length === 1;
  return <View style={[styles.card, plain && styles.plain]}>
    <View><Txt role="bodyStrong">{name}</Txt><Txt role="meta" tone="soft">{when(date)}</Txt></View>
    {shown.map((m, i) => <View key={`${m.id}-${i}`} style={styles.move}>{one && nameOf(m.id) === name ? null : <Txt role="meta">{nameOf(m.id)}</Txt>}<SetLines id={m.id} sets={m.sets} /></View>)}
    {note ? <Txt role="meta" tone="soft">{note}</Txt> : null}
    {more > 0 ? <Button small kind="plain" label={all ? 'Show less' : `Show ${plural(more, 'more movement')}`} onPress={() => setAll(!all)} style={styles.more} /> : null}
  </View>;
}
const useStyles = makeStyles(({ c }) => ({ card: { backgroundColor: c.panel, borderRadius: size.card, borderWidth: size.line, borderColor: c.line, padding: space.s16, gap: space.s12 }, plain: { borderWidth: 0, padding: 0, backgroundColor: undefined }, move: { gap: space.s4 }, more: { alignSelf: 'flex-start', paddingHorizontal: 0 } }));
