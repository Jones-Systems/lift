import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../../../../features/shared/icons';
import { webChoice } from '../../../../features/shared/webChoice';
import { partial, time, type Saved } from '../../../progress/model';
import { countOf, loadText, setLabel } from '../model';
import { Rise, Tap } from '../motion';
import { Button, Card, d, light, theme, Txt, useLarge } from '../ui';
import { fullDate, minutesOf, minutesText, shortDay, weightOf, weightText, type Unit } from './data';
import { MoverFigure } from './Figures';
import { beamsOf, Rising } from './RaySun';

function Sets({ workout, unit, narrow }: { workout: Saved; unit: Unit; narrow: boolean }) {
  const done = workout.plan.moves.map(move => ({ move, sets: workout.entries.filter(entry => entry.moveId === move.id) })).filter(({ sets }) => sets.length);
  return done.map(({ move, sets }, i) => {
    const same = sets.every(set => set.kg === sets[0].kg);
    return (
      <Rise key={move.id} index={i} distance={-18} tilt={i % 2 ? -0.6 : 0.6}>
        <View style={s.move}>
          <MoverFigure mover={{ ...move, kg: Math.max(...sets.map(set => set.kg)) }} size={narrow ? d.history.figureNarrow : d.history.figure} />
          <View style={s.fill}>
            <View style={s.moveName}>
              <Txt role="strong">{move.name}</Txt>
              {same && <Txt role="small" tone="muted">{loadText(sets[0].kg, unit)}</Txt>}
            </View>
            <View style={[s.sets, narrow && s.close]}>
              {sets.map((set, n) => (
                <View key={n} accessible accessibilityLabel={`${move.name}, set ${n + 1}, ${setLabel(set, unit)}`} style={[s.set, n % 2 ? d.cut.b : d.cut.a]}>
                  <Txt role="strong" center>{countOf(set.reps, 'rep')}</Txt>
                  {!same && <Txt role="small" tone="muted" center>{loadText(set.kg, unit)}</Txt>}
                </View>
              ))}
            </View>
          </View>
        </View>
      </Rise>
    );
  });
}

/** One saved workout: its day, its facts and a sunrise with a ray for every set. It opens where it stands. */
export function WorkoutCard({ workout, unit, index, open, lit, toggle, recap, resume }: {
  workout: Saved; unit: Unit; index: number; open: boolean; lit: boolean; toggle(): void; recap(): void; resume?(): void;
}) {
  const large = useLarge();
  const narrow = useWindowDimensions().width < 360;
  const part = partial(workout);
  const facts = `${minutesText(minutesOf(workout.seconds))}, ${weightText(weightOf(workout, unit), unit)}`;
  return (
    <Card cut={(['a', 'b', 'c'] as const)[index % 3]} color={lit ? light.butter : theme.card} style={s.card}>
      <Tap depth={0.985} testID={`history-${workout.id}`} onPress={toggle} style={[s.row, large && s.rowLarge]}
        accessibilityLabel={`${fullDate(workout.savedAt)}, ${time(workout.savedAt)}, ${workout.plan.name}${part ? ', Partial' : ''}, ${countOf(workout.entries.length, 'set')}, ${facts}`}
        accessibilityHint={open ? 'Hides the sets' : 'Shows every set'} accessibilityState={{ expanded: open }} {...webChoice('button', { expanded: open })}>
        <View style={s.words}>
          <Txt role="title">{shortDay(workout.savedAt)}</Txt>
          <View style={s.nameLine}>
            <Txt>{workout.plan.name}</Txt>
            {part && <View style={s.part}><Txt role="small" tone="accent">Partial</Txt></View>}
          </View>
          <View style={s.factLine}>
            <Txt role="small" tone="muted">{facts}</Txt>
            <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color={theme.action} />
          </View>
        </View>
        <View style={large && s.right}>
          <Rising beams={beamsOf(workout)} width={d.history.sunrise[large ? 'large' : narrow ? 'narrow' : 'width']} index={Math.min(index, 6)} open={open} />
        </View>
      </Tap>
      {open && (
        <View style={s.details}>
          {part && <Txt>{`${workout.entries.length} of ${countOf(workout.plan.total, 'set')} done. A shorter one still counts.`}</Txt>}
          <Sets workout={workout} unit={unit} narrow={narrow} />
          <View style={s.actions}>
            {resume && <Button label="Resume workout" onPress={resume} wide={!large} />}
            <Button kind="soft" label="View recap" onPress={recap} wide={!large && !resume} />
          </View>
        </View>
      )}
    </Card>
  );
}

const s = StyleSheet.create({
  fill: { flexGrow: 1, flexShrink: 1 },
  card: { padding: 0, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'flex-end', paddingLeft: d.gap.lg, paddingRight: d.gap.md, gap: d.gap.sm },
  rowLarge: { flexDirection: 'column', alignItems: 'stretch' },
  right: { alignSelf: 'flex-end' },
  words: { flexGrow: 1, flexShrink: 1, paddingVertical: d.gap.md },
  nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: d.gap.sm },
  factLine: { flexDirection: 'row', alignItems: 'center', gap: d.gap.xs },
  part: { backgroundColor: light.peach, borderRadius: d.round.sm, paddingHorizontal: d.gap.sm },
  details: { backgroundColor: light.foam, paddingHorizontal: d.gap.lg, paddingVertical: d.gap.md, gap: d.gap.md },
  move: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm },
  moveName: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: d.gap.sm, marginBottom: d.gap.xs },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm },
  close: { gap: d.gap.xs },
  set: { minWidth: d.history.set, backgroundColor: theme.card, paddingHorizontal: d.gap.sm, paddingVertical: d.gap.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm, marginTop: d.gap.xs },
});
