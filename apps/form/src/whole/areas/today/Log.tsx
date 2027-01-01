// What someone did, side by side: each set with its reps and weight.
import { View } from 'react-native';
import { nameOf, sayAmount, sayLoad, saySet } from '../../core/facts';
import { useForm } from '../../core/store';
import type { DoneMove, SetGoal } from '../../core/types';
import { Txt } from '../../kit';
import { makeStyles, size, space } from '../../look';
import { sizes } from './tokens';

export function SetTiles({ id, sets, onStage }: { id: string; sets: readonly SetGoal[]; /** On the colored top. */ onStage?: boolean }) {
  const { s } = useForm(), styles = useStyles(), units = s.profile.units;
  return <View style={styles.tiles}>{sets.map((x, i) => <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${saySet(x, id, units)}`} style={[styles.tile, onStage && styles.onStage]}>
    <Txt role="caption" tone="soft">{`Set ${i + 1}`}</Txt><Txt role="meta" digits>{sayAmount(x)}</Txt>{x.load ? <Txt role="meta" digits>{sayLoad(x, id, units)}</Txt> : null}</View>)}</View>;
}
export function Log({ moves }: { moves: readonly DoneMove[] }) {
  const styles = useStyles();
  return <View style={styles.log}>{moves.map((m, i) => <View key={`${m.id}-${i}`} style={styles.move}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><SetTiles id={m.id} sets={m.sets} /></View>)}</View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, tile: { flexGrow: 1, flexBasis: 0, ...(roomy ? sizes.tileRoomy : sizes.tile), paddingVertical: space.s8, paddingHorizontal: space.s12, borderRadius: size.small, backgroundColor: c.quiet }, onStage: { backgroundColor: c.panel },
  log: { gap: space.s20 }, move: { gap: space.s8 },
}));
