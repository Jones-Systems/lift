import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { webChoice } from '../../../../features/shared/webChoice';
import { partial, time, type Saved } from '../../../progress/model';
import { countOf, loadText, setLabel, type Snack } from '../model';
import { Tap } from '../motion';
import { Fold, Mark, useFold } from '../plan/fold';
import { Chevron } from '../plan/MoveRow';
import { Button, d, Txt, useGround, useLarge } from '../ui';
import { fullDate, minutesOf, minutesText, weightOf, weightText, type Unit } from './data';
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
          <Txt role="small" tone="muted">{`${facts}${short ? `, ${workout.entries.length} of ${countOf(workout.plan.total, 'set')} done` : ''}`}</Txt>
        </View>
        <Chevron open={open} />
      </Tap>
      <Fold fold={fold}>
        <View style={s.details}>
          <SetsDone workout={workout} unit={unit} />
          <View style={s.actions}>
            {resume && <Button label="Resume workout" onPress={resume} wide={!large} />}
            <Button kind="soft" label="View recap" onPress={recap} wide={!large} />
          </View>
        </View>
      </Fold>
    </View></Mark>
  );
}

function SetsDone({ workout, unit }: { workout: Saved; unit: Unit }) {
  const ground = useGround();
  return workout.plan.moves.map(move => {
    const sets = workout.entries.filter(entry => entry.moveId === move.id);
    if (!sets.length) return null;
    const same = sets.every(set => set.kg === sets[0].kg);
    return (
      <View key={move.id} style={s.move}>
        <View style={s.moveName}>
          <Txt role="strong">{move.name}</Txt>
          {same && <Txt role="small" tone="muted">{loadText(sets[0].kg, unit)}</Txt>}
        </View>
        <View style={s.sets}>
          {sets.map((set, n) => (
            <View key={n} accessible accessibilityLabel={`${move.name}, set ${n + 1}, ${setLabel(set, unit)}`} style={[s.set, { backgroundColor: ground.panel }]}>
              <Txt>{countOf(set.reps, 'rep')}</Txt>
              {!same && <Txt role="small" tone="muted">{loadText(set.kg, unit)}</Txt>}
            </View>
          ))}
        </View>
      </View>
    );
  });
}

/** A short burst of movement takes one slim line. */
export function SnackEntry({ snack, lit }: { snack: Snack; lit?: number }) {
  const minutes = minutesText(minutesOf(snack.seconds));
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
  move: { gap: d.gap.xs },
  moveName: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: d.gap.sm },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm },
  set: { paddingHorizontal: d.gap.md, paddingVertical: d.gap.sm, borderRadius: d.round.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm },
  snack: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, paddingVertical: d.gap.sm },
});
