import { tokens as v3 } from '../features/shared/editions.tokens';
import { StyleSheet, Text, View } from 'react-native';
import { KG_PER_LB, loadLabel } from '../features/training/model';
import { formatRest } from '../features/training/workoutView';
import type { Profile, Session, Theme } from './contract';
import { liftedKg } from './demoStore';
import { Action, Pair, Type } from './kit';
import { useAdvanced } from './options';
import { heaviestSet } from './progress/model';

/** Whole units read better than decimals for a sum. */
export function liftedLabel(kg: number, unit: Profile['unit']) {
  return `${Math.round(unit === 'kg' ? kg : kg / KG_PER_LB).toLocaleString('en-US')} ${unit}`;
}

/**
 * The two follow-ups after a save. They are one choice between two views of
 * the same record, so they share a row and a weight.
 */
export function FollowUps({ theme, stacked, plain, onWorkout, onWeek }: {
  theme: Theme; stacked: boolean; plain: boolean; onWorkout(): void; onWeek(): void;
}) {
  return (
    <Pair stacked={stacked}>
      <Action theme={theme} kind="tonal" icon={plain ? undefined : 'list-checks'} label="View workout" onPress={onWorkout}
        fill={!stacked} testID="recap-view-workout" hint="Opens this workout’s saved sets in your history" />
      <Action theme={theme} kind="tonal" icon={plain ? undefined : 'calendar-days'} label="This week" onPress={onWeek}
        fill={!stacked} testID="recap-this-week" hint="Opens your progress for this week" />
    </Pair>
  );
}

/** Weight moved in this workout. Advanced adds the heaviest set and, when logged live, the quickest split. */
export function Lifted({ theme, session, unit, center = false }: {
  theme: Theme; session: Session; unit: Profile['unit']; center?: boolean;
}) {
  const advanced = useAdvanced();
  const total = liftedKg(session);
  if (!total) return null;
  const top = heaviestSet(session.entries);
  const splits = session.entries.flatMap(entry => entry.split === undefined ? [] : [entry.split]);
  const figure = { fontFamily: theme.id === 'pace' ? v3.font.figure : theme.display, color: theme.ink };
  const row = [s.row, center && s.center];
  return (
    <View style={[s.ledger, { borderColor: theme.line }]} testID="recap-lifted">
      <View style={row} accessible accessibilityLabel={`Total weight lifted, ${liftedLabel(total, unit)}`}>
        <Type theme={theme} color={theme.muted} style={s.shrink}>Total weight lifted</Type>
        <Text style={[s.value, figure]}>{liftedLabel(total, unit)}</Text>
      </View>
      {advanced && top && (
        <View style={row} accessible accessibilityLabel={`Heaviest set, ${loadLabel(top.kg, unit)} for ${top.reps} reps`}>
          <Type theme={theme} color={theme.muted} style={s.shrink}>Heaviest set</Type>
          <Type theme={theme} style={{ fontFamily: theme.bold }}>{`${loadLabel(top.kg, unit)} × ${top.reps}`}</Type>
        </View>
      )}
      {advanced && splits.length > 1 && (
        <View style={row} accessible accessibilityLabel={`Quickest set, ${formatRest(Math.min(...splits) * 1000)}`}>
          <Type theme={theme} color={theme.muted} style={s.shrink}>Quickest set</Type>
          <Type theme={theme} style={{ fontFamily: theme.bold }}>{formatRest(Math.min(...splits) * 1000)}</Type>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  ledger: { borderTopWidth: v3.stroke.line, paddingTop: v3.space.s10, gap: v3.space.s6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: v3.space.s12 },
  center: { justifyContent: 'center' },
  shrink: { flexShrink: 1 },
  value: { fontSize: v3.typeSize.pt24, lineHeight: v3.leading.pt29, letterSpacing: v3.tracking.tight55, fontVariant: ['tabular-nums'] },
});
