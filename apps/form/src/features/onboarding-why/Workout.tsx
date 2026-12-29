// One workout from the first set to the history entry.
import { StyleSheet, View } from 'react-native';
import { variant, type PlanItem } from './model';
import { size as Z, space as S } from './tokens';
import { Button, OnField, T, Title, useUi } from './ui';

export type DoneSet = Readonly<{ reps: number; load: number | null; feel: 'easy' | 'right' | 'hard' | null }>;
export type DoneItem = Readonly<{ item: PlanItem; sets: readonly DoneSet[] }>;
export type WorkoutSummary = Readonly<{ name: string; seconds: number; items: readonly DoneItem[]; pounds: number; sets: number }>;

export function WorkoutScreen({ items, name, onLeave, onFinished }: { items: readonly PlanItem[]; name: string; onLeave: () => void; onFinished: (summary: WorkoutSummary) => void; initial?: string }) {
  const { c } = useUi();
  return (
    <OnField>
      <View style={[s.fill, { backgroundColor: c.field }]}>
        <Title>{name}</Title>
        {items.map((i) => <T key={i.pattern}>{variant(i.variant).name}</T>)}
        <Button label="Finish" onPress={() => onFinished({ name, seconds: 0, items: [], pounds: 0, sets: 0 })} />
        <Button kind="second" label="Leave" onPress={onLeave} />
      </View>
    </OnField>
  );
}
const s = StyleSheet.create({ fill: { flex: 1, padding: Z.gutter, gap: S.m } });
