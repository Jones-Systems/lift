// A set's own numbers to slide: reps or seconds, and the weight in the units someone reads.
import { View } from 'react-native';
import { movementById } from '../../movements/data/movements';
import { useForm } from '../../whole/core/store';
import type { SetGoal } from '../../whole/core/types';
import { makeStyles, space } from '../../whole/look';
import { Slider } from './parts';

const KG = 2.205;
/** Weights are kept in pounds. In kilograms the row still moves in even steps. */
export function LoadSlider({ value, onChange, testID, label = 'Weight', each }: { value: number | null; onChange: (load: number) => void; testID: string; label?: string; /** One in each hand. */ each?: boolean }) {
  const { s } = useForm(), kg = s.profile.units === 'kg', step = kg ? 2 : 5, shown = value === null ? null : kg ? Math.round(value / KG) : value;
  return <Slider testID={testID} label={label} unit={each ? `${s.profile.units} each` : s.profile.units} value={shown} empty="Weight" step={step} least={step} most={kg ? 140 : 300} onChange={(n) => onChange(kg ? Math.round(n * KG * 10) / 10 : n)} />;
}
export function SetSliders({ id, set, onChange, testID }: { id: string; set: SetGoal; onChange: (next: SetGoal) => void; testID: string }) {
  const styles = useStyles(), loaded = !/body/i.test(movementById[id].loadLabel);
  return <View style={styles.pair}>{set.secs !== undefined ? <Slider testID={`${testID}-secs`} label="Seconds" unit="sec" value={set.secs} step={5} least={5} most={300} onChange={(secs) => onChange({ ...set, secs })} /> : <Slider testID={`${testID}-reps`} label="Reps" unit="reps" value={set.reps ?? 0} step={1} least={1} most={60} onChange={(reps) => onChange({ ...set, reps })} />}
    {loaded ? <LoadSlider testID={`${testID}-load`} value={set.load} onChange={(load) => onChange({ ...set, load })} /> : null}</View>;
}
const useStyles = makeStyles(() => ({ pair: { gap: space.s8, paddingVertical: space.s8 } }));
