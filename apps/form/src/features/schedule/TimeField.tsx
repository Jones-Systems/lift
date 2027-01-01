// Exact time of day: hour (1–12, wraps), minute (00/15/30/45) and AM | PM. The value is the stored 24-hour 'HH:MM'.
// The minute steps carry like a clock: 6:45 + 15 min is 7:00, 7:00 − 15 min is 6:45, and 11:45 AM + 15 min is 12:00 PM.
// Presentational: the sheet owns whether the field is open.
import { StyleSheet, View } from 'react-native';
import { Segmented, StepperField } from '../shared/ui';
import { t } from '../shared/tokens';
import { joinExact, splitExact } from './dates';
import { SC } from './copy';

const QUARTER = 15;
const HOUR = 60;
const DAY = 24 * HOUR;
const two = (n: number) => String(n).padStart(2, '0');

/** The next quarter hour in the direction of travel; an off-grid minute (06:35) snaps to the grid first. No carry. */
export function stepMinute(minute: number, delta: -1 | 1): number {
  const next = delta > 0 ? (Math.floor(minute / QUARTER) + 1) * QUARTER : (Math.ceil(minute / QUARTER) - 1) * QUARTER;
  return ((next % HOUR) + HOUR) % HOUR;
}
export const stepHour = (hour: number, delta: -1 | 1): number => ((hour - 1 + delta + 12) % 12) + 1;

/**
 * The stored 'HH:MM' one quarter hour later or earlier, carrying into the hour (and AM/PM, and across midnight):
 * '06:45' + 1 → '07:00', '07:00' − 1 → '06:45', '11:45' + 1 → '12:00', '23:45' + 1 → '00:00'. An off-grid minute
 * snaps to the grid in the direction of travel first ('06:35' + 1 → '06:45').
 */
export function stepQuarter(at: string, delta: -1 | 1): string {
  const { hour, minute, pm } = splitExact(at);
  const hour24 = (hour % 12) + (pm ? 12 : 0);
  const total = hour24 * HOUR + minute;
  const next = delta > 0 ? (Math.floor(total / QUARTER) + 1) * QUARTER : (Math.ceil(total / QUARTER) - 1) * QUARTER;
  const wrapped = ((next % DAY) + DAY) % DAY;
  return `${two(Math.floor(wrapped / HOUR))}:${two(wrapped % HOUR)}`;
}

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
        <StepperField label="Minute" value={two(face.minute)} testID={`${testID}-minute`}
          onStep={delta => onChange(stepQuarter(joinExact(face), delta))} />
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
