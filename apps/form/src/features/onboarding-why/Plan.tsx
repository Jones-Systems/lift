// The first plan. The green field that was Form's side has grown over the whole screen, and the plan stands on it.
import { ScrollView, StyleSheet, View } from 'react-native';
import { buildPlan, doseOf, loadOf, variant, type Answers, type PatternId, type Plan, type PlanSet, type ScreenId, type VariantId } from './model';
import { size as Z, space as S } from './tokens';
import { Button, OnField, T, Title, useUi } from './ui';

export type Edit = { variant?: VariantId; sets?: readonly PlanSet[]; out?: boolean };
export type Edits = Partial<Record<PatternId, Edit>> & { order?: readonly PatternId[] };

export function applyEdits(plan: Plan, edits: Edits): Plan {
  return { ...plan, items: plan.items.filter((i) => !edits[i.pattern]?.out).map((i) => ({ ...i, variant: edits[i.pattern]?.variant ?? i.variant, sets: edits[i.pattern]?.sets ?? i.sets })) };
}

export function PlanScreen({ answers, edits, onBegin }: { answers: Answers; edits: Edits; setEdits: (next: Edits) => void; onGo: (screen: ScreenId) => void; onBegin: () => void; onSave: () => void; saved: boolean; initial?: string }) {
  const { c } = useUi(), plan = applyEdits(buildPlan(answers), edits);
  return (
    <OnField>
      <View style={[s.fill, { backgroundColor: c.field }]}>
        <ScrollView contentContainerStyle={s.body}>
          <Title>{plan.name}</Title>
          {plan.items.map((i) => <T key={i.pattern}>{`${variant(i.variant).name}, ${doseOf(i)}, ${loadOf(i.sets[0])}`}</T>)}
        </ScrollView>
        <View style={s.foot}><Button label="Look at the first workout" onPress={onBegin} /></View>
      </View>
    </OnField>
  );
}
const s = StyleSheet.create({ fill: { flex: 1 }, body: { paddingHorizontal: Z.gutter, gap: S.m }, foot: { padding: Z.gutter } });
