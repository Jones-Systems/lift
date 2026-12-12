import { tokens as v3 } from '../features/shared/editions.tokens';
import { PlannedGrip } from './athlete/PlannedGrip';
import { useState } from 'react';
import { ScrollView, StyleSheet, View, Pressable } from 'react-native';
import { Icon } from '../features/shared/icons';
import { PaperFigure } from '../features/shared/illustration';
import { haptic } from '../features/shared/motion';
import { loadLabel } from '../features/training/model';
import type { Direction, Move, Profile, Plan as PlanModel, Theme } from './contract';
import { dayNames } from './intake/model';
import { Action, Type } from './kit';

function Movement({ move, theme, unit, reduced, open, toggle }: {
  move: Move; theme: Theme; unit: Profile['unit']; reduced: boolean; open: boolean; toggle(): void;
}) {
  return (
    <View style={[s.item, { borderColor: theme.line }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={toggle}
        style={({ pressed }) => [s.row, { opacity: pressed ? 0.65 : 1 }]}>
        <PlannedGrip move={move}>
          <PaperFigure movement={move.movement} size={60} decorative />
        </PlannedGrip>
        <View style={s.fill}>
          <Type theme={theme} role="strong">{move.name}</Type>
          <Type theme={theme} color={theme.muted}>
            {move.sets} {move.sets === 1 ? 'set' : 'sets'} × {move.reps} reps{move.kg ? ' · ' + loadLabel(move.kg, unit) : ''}
          </Type>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} color={theme.ink} size={20} />
      </Pressable>
      {open && (
        <View style={[s.hint, { backgroundColor: theme.soft, borderRadius: theme.radius }]}>
          <PlannedGrip move={move}>
            <PaperFigure size={152} movement={move.movement} state={reduced ? 'still' : 'demo'} decorative />
          </PlannedGrip>
          <Type theme={theme} style={s.center}>{move.cue}</Type>
        </View>
      )}
    </View>
  );
}

export function Plan({ design, profile, plan, active, reduced, setDuration, edit, start }: {
  design: Direction; profile: Profile; plan: PlanModel; active: boolean; reduced: boolean;
  setDuration(minutes: Profile['minutes']): void; edit(): void; start(): void;
}) {
  const { theme, Scene } = design;
  const [expanded, expand] = useState('');
  return (
    <ScrollView testID="studio-plan" contentContainerStyle={s.page}>
      <Type theme={theme} role="display">Your plan</Type>
      <Type theme={theme} color={theme.muted}>{dayNames(profile.days)}</Type>
      <PlannedGrip move={plan.moves[0]}>
        <Scene kind="plan" height={116} reduced={reduced} movement={plan.moves[0]?.movement} total={plan.total} />
      </PlannedGrip>
      <Type theme={theme} role="title">{plan.name}</Type>
      <Type theme={theme}>{active ? 'Your current workout stays as it was when you started.' : plan.reason}</Type>
      {!!plan.total && <>
        {!active && (
          <View style={[s.choices, { backgroundColor: theme.soft, borderRadius: theme.radius }]}>
            {([10, 20, 35] as const).map(minutes => {
              const selected = minutes === profile.minutes;
              return <Pressable key={minutes} accessibilityRole="button" accessibilityState={{ selected }}
                onPress={() => { haptic('selection'); setDuration(minutes); expand(''); }}
                style={[s.choice, { backgroundColor: selected ? theme.action : 'transparent', borderRadius: theme.radius }]}>
                <Type theme={theme} role="strong" color={selected ? theme.onAction : theme.ink} style={s.center}>{minutes} min</Type>
              </Pressable>;
            })}
          </View>
        )}
        <View accessibilityLiveRegion="polite">
          <Type theme={theme} color={theme.muted}>{plan.moves.length} movements · {plan.total} sets</Type>
        </View>
        <Action theme={theme} label={active ? 'Resume workout' : 'Start workout'} onPress={start} />
        <View>
          {plan.moves.map(move => (
            <Movement key={move.id} move={move} unit={profile.unit} theme={theme} reduced={reduced}
              open={expanded === move.id} toggle={() => expand(expanded === move.id ? '' : move.id)} />
          ))}
        </View>
      </>}
      {!active && <Action theme={theme} kind="outline" label="Edit my plan" onPress={edit} />}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { paddingHorizontal: v3.space.s22, paddingTop: v3.space.s22, paddingBottom: v3.space.s32, gap: v3.space.s12 },
  fill: { flex: 1 }, center: { textAlign: 'center' },
  item: { borderBottomWidth: StyleSheet.hairlineWidth },
  hint: { marginBottom: v3.space.s12, alignItems: 'center', paddingHorizontal: v3.space.s14, paddingVertical: v3.space.s14, gap: v3.space.s6 },
  row: { paddingVertical: v3.space.s10, minHeight: v3.size.pt68, flexDirection: 'row', alignItems: 'center', gap: v3.space.s10 },
  choices: { flexDirection: 'row', padding: v3.space.s4, flexWrap: 'wrap' },
  choice: { minWidth: v3.size.pt74, minHeight: v3.size.pt46, flex: 1, paddingVertical: v3.space.s9, justifyContent: 'center', alignItems: 'center' },
});
