import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { webChoice } from '../../../../features/shared/webChoice';
import { partial, time, type Saved } from '../../../progress/model';
import { countOf, loadText, setLabel, type Snack } from '../model';
import { Tap } from '../motion';
import { Fold, Mark, useFold } from '../plan/fold';
import { Chevron } from '../plan/MoveRow';
import { Button, d, Txt, useLarge } from '../ui';
import { fullDate, minutesOf, minutesText, snackMinutes, weightOf, weightText, type Unit } from './data';
import { g } from './tokens';

const say = (at: number, options: Intl.DateTimeFormatOptions) => new Date(at).toLocaleDateString('en-US', options);

/** One saved workout: its day, name, time and weight on two lines. It opens in place to every set. */
export function WorkoutEntry({ workout, unit, open, lit, toggle, recap, resume }: {
  workout: Saved; unit: Unit; open: boolean; /** Goes up when someone jumps to this workout. */ lit?: number; toggle(): void; recap(): void; resume?(): void;
}) {
  const large = useLarge();
  const box = useRef<View>(null);
  const fold = useFold(open, box);
  const short = partial(workout);
  const facts = `${minutesText(minutesOf(workout.seconds))}, ${weightText(weightOf(workout, unit), unit)}`;
  return (
    <Mark on={lit}><View ref={box} collapsable={false}>
      <Tap testID={`history-${workout.id}`} onPress={toggle} style={s.row}
        accessibilityLabel={`${fullDate(workout.savedAt)}, ${time(workout.savedAt)}, ${workout.plan.name}${short ? ', Partial' : ''}, ${countOf(workout.entries.length, 'set')}, ${facts}`}
        accessibilityHint={open ? 'Hides the sets' : 'Shows every set'} accessibilityState={{ expanded: open }} {...webChoice('button', { expanded: open })}>
        {!large && (
          <View style={s.day}>
            <Txt role="strong">{say(workout.savedAt, { weekday: 'short' })}</Txt>
            <Txt role="small" tone="muted">{say(workout.savedAt, { month: 'short', day: 'numeric' })}</Txt>
          </View>
        )}
        <View style={s.words}>
          {large && <Txt role="small" tone="muted">{say(workout.savedAt, { weekday: 'short', month: 'short', day: 'numeric' })}</Txt>}
          <Txt role="strong">{workout.plan.name}</Txt>
          <Txt role="small" tone="muted">{`${facts}${short ? `, ${workout.entries.length} of ${countOf(workout.plan.total, 'set')}` : ''}`}</Txt>
        </View>
        <Chevron open={open} />
      </Tap>
      <Fold fold={fold}>
        <View style={s.details}>
          <SetsDone workout={workout} unit={unit} />
          <View style={s.actions}>
            {resume && <Button label="Resume workout" text={large ? undefined : 'Resume'} onPress={resume} wide={!large} />}
            <Button kind="soft" label="View recap" onPress={recap} wide={!large} />
          </View>
        </View>
      </Fold>
    </View></Mark>
  );
}

/** Every set as it was done, one line for an exercise. A weight that changed between sets is written with its reps. */
function SetsDone({ workout, unit }: { workout: Saved; unit: Unit }) {
  return (
    <View style={s.moves}>
      {workout.plan.moves.map(move => {
        const sets = workout.entries.filter(entry => entry.moveId === move.id);
        if (!sets.length) return null;
        const same = sets.every(set => set.kg === sets[0].kg);
        return (
          <View key={move.id} accessible accessibilityLabel={`${move.name}. ${sets.map((set, n) => `Set ${n + 1}, ${setLabel(set, unit)}`).join('. ')}`} style={s.move}>
            <View style={s.name}>
              <Txt role="strong">{move.name}</Txt>
              {same && <Txt role="small" tone="muted">{loadText(sets[0].kg, unit)}</Txt>}
            </View>
            <View>
              {same ? <Txt>{`${sets.map(set => set.reps).join(', ')} reps`}</Txt>
                : sets.map((set, n) => <Txt key={n} role="small">{`${countOf(set.reps, 'rep')}, ${loadText(set.kg, unit)}`}</Txt>)}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** A short burst of movement takes one slim line. */
export function SnackEntry({ snack, lit }: { snack: Snack; lit?: number }) {
  const counted = snackMinutes(snack.seconds);
  const minutes = counted ? minutesText(counted) : 'under 1 min';
  const large = useLarge();
  const weekday = say(snack.at, { weekday: 'short' }), date = say(snack.at, { month: 'short', day: 'numeric' });
  return (
    <Mark on={lit}>
      <View accessible accessibilityLabel={`${fullDate(snack.at)}, snack, ${snack.name}, ${minutes}`} style={s.snack}>
        {!large && <Txt role="small" tone="muted" style={s.day}>{date}</Txt>}
        <Txt role="small" style={s.words}>{large ? `${weekday}, ${date}. ${snack.name}` : snack.name}</Txt>
        <Txt role="small" tone="muted">{minutes}</Txt>
      </View>
    </Mark>
  );
}

const s = StyleSheet.create({
  day: { width: g.day },
  words: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, paddingVertical: d.gap.sm, minHeight: d.touch + d.gap.lg },
  details: { gap: d.gap.lg, paddingTop: d.gap.xs, paddingBottom: d.gap.xl },
  moves: { gap: d.gap.md },
  move: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: d.gap.md },
  name: { flexGrow: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm },
  snack: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, paddingVertical: d.gap.sm },
});
