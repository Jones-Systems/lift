// Exact time of day: hour (1–12, wraps), minute (00/15/30/45, wraps without carrying) and AM | PM. The value is the
// stored 24-hour 'HH:MM'. Presentational: the sheet owns whether the field is open.
import { StyleSheet, View } from 'react-native';
import { Segmented, StepperField } from '../shared/ui';
import { t } from '../shared/tokens';
import { joinExact, splitExact } from './dates';
import { SC } from './copy';

/** The next quarter hour in the direction of travel; an off-grid minute (06:35) snaps to the grid first. */
export function stepMinute(minute: number, delta: -1 | 1): number {
  const next = delta > 0 ? (Math.floor(minute / 15) + 1) * 15 : (Math.ceil(minute / 15) - 1) * 15;
  return ((next % 60) + 60) % 60;
}
export const stepHour = (hour: number, delta: -1 | 1): number => ((hour - 1 + delta + 12) % 12) + 1;

export function TimeField({ value, onChange, testID = 'a-reschedule-exact-field' }: {
  value: string; onChange(value: string): void; testID?: string;
}) {
  const face = splitExact(value);
  const apply = (next: Partial<typeof face>) => onChange(joinExact({ ...face, ...next }));
  return (
    <View testID={testID} style={s.stack}>
      <View style={s.row}>
        <StepperField label="Hour" value={String(face.hour)} testID={`${testID}-hour`}
          onStep={delta => apply({ hour: stepHour(face.hour, delta) })} />
        <StepperField label="Minute" value={String(face.minute).padStart(2, '0')} testID={`${testID}-minute`}
          onStep={delta => apply({ minute: stepMinute(face.minute, delta) })} />
      </View>
      <Segmented testID={`${testID}-period`} selected={face.pm ? 'pm' : 'am'} onSelect={period => apply({ pm: period === 'pm' })}
        items={[{ value: 'am', label: SC.amLabel }, { value: 'pm', label: SC.pmLabel }]} />
    </View>
  );
}

const s = StyleSheet.create({
  stack: { gap: t.space.s12 },
  row: { flexDirection: 'row', gap: t.space.s12, flexWrap: 'wrap' },
});
