// The two numbers of a set. On a narrow phone "each side" was cut short beside the plus, so here it says "a side".
import type { ComponentProps } from 'react';
import { View } from 'react-native';
import { perSide, sayLoad } from '../../whole/core/facts';
import { makeStyles, space, useLook } from '../../whole/look';
import { movementById } from '../../movements/data/movements';
import { useForm } from '../../whole/core/store';
import { Amount, Amounts as Shared } from '../shared/training/Amount';

export function Amounts(p: ComponentProps<typeof Shared>) {
  const { narrow } = useLook(), { s } = useForm(), styles = useStyles(), { id, set, onChange, off, testID = '', loaded = set.load !== null } = p;
  if (!narrow || !perSide(id) || set.secs !== undefined) return <Shared {...p} />;
  const units = s.profile.units, each = !!movementById[id]?.gear.includes('dumbbells') && / each$/.test(sayLoad(set, id, units));
  return <View style={styles.both}><Amount testID={`${testID}reps`} what="reps" unit="reps a side" shows="a side" value={set.reps ?? 1} onChange={(reps) => onChange({ reps })} />
    {loaded ? <Amount testID={`${testID}load`} what="load" unit={each ? `${units} each` : undefined} value={set.load} off={off} onChange={(load) => onChange({ load })} /> : null}</View>;
}
const useStyles = makeStyles(() => ({ both: { flexDirection: 'row', gap: space.s8, zIndex: 2 } }));
