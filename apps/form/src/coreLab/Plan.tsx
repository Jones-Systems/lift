import { tokens as v3 } from '../features/shared/editions.tokens';
import { PlannedGrip } from './athlete/PlannedGrip';
import { useState } from 'react';
import { ScrollView, StyleSheet, View, Pressable } from 'react-native';
import { Icon } from '../features/shared/icons';
import { PaperFigure } from '../features/shared/illustration';
import { haptic } from '../features/shared/motion';
import { loadLabel } from '../features/training/model';
import type { Direction, Move, Profile, Plan as PlanModel, Theme } from './contract';
import { Picker } from './editor/Picker';
import { Glide } from './Glide';
import { dayNames, equipment, optionTitle } from './intake/model';
import { Action, Type } from './kit';
import { PlanRow } from './PlanRow';
import { Row } from './Profile';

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

type OwnPlan = {
  /** True for a workout the person has changed. */ edited: boolean; /** The first visit greets. */ greeting: boolean;
  /** Missing while a workout is open. */ edit?(): void; schedule(): void; change(old: Move, next: Move): void;
};

export function Plan({ design, profile, plan, active, reduced, setDuration, edit, start, own }: {
  design: Direction; profile: Profile; plan: PlanModel; active: boolean; reduced: boolean;
  setDuration(minutes: Profile['minutes']): void; /** Opens the training settings. */ edit(): void; start(): void;
  /** For an edition whose workout can be edited itself. Settings and schedule then have their own ways in. */ own?: OwnPlan;
}) {
  const { theme, Scene } = design;
  const [expanded, expand] = useState('');
  const [arrive] = useState(!!own?.greeting);
  const [swapping, swap] = useState<Move>();
  const [fresh, setFresh] = useState('');
  const still = own ? 'This workout is open, so it stays as you started it. Finish it to make changes.'
    : 'Your current workout stays as it was when you started.';
  const page = (
    <ScrollView testID="studio-plan" contentContainerStyle={s.page}>
      <Type theme={theme} role="display">Your plan</Type>
      <Type theme={theme} color={theme.muted}>{dayNames(profile.days)}</Type>
      <PlannedGrip move={plan.moves[0]}>
        <Scene kind="plan" height={116} reduced={reduced} movement={plan.moves[0]?.movement} total={plan.total} />
      </PlannedGrip>
      <Type theme={theme} role="title">{plan.name}</Type>
      <Type theme={theme}>{active ? still : own?.edited ? 'Your edited version. The original plan is kept.' : plan.reason}</Type>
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
          {own ? plan.moves.map((move, order) => (
            // The place keeps its row when another exercise takes it.
            <PlanRow key={order} move={move} order={order} unit={profile.unit} theme={theme} arrive={arrive || fresh === move.id}
              open={expanded === move.id} toggle={() => expand(expanded === move.id ? '' : move.id)}
              swap={own.edit && (() => swap(move))} />
          )) : plan.moves.map(move => (
            <Movement key={move.id} move={move} unit={profile.unit} theme={theme} reduced={reduced}
              open={expanded === move.id} toggle={() => expand(expanded === move.id ? '' : move.id)} />
          ))}
        </View>
      </>}
      {!own && !active && <Action theme={theme} kind="outline" label="Edit my plan" onPress={edit} />}
      {own && !active && (
        <Glide style={[s.after, { backgroundColor: theme.paper }]}>
          {own.edit && <Action theme={theme} kind="outline" label="Edit workout" onPress={own.edit} />}
          <View>
            <Row design={design} icon="calendar-days" label="Weekly schedule" detail={dayNames(profile.days)} press={own.schedule} />
            <Row design={design} icon="settings-2" label="Training settings"
              detail={`${optionTitle(equipment, profile.equipment)} · ${profile.minutes} min`} press={edit} />
          </View>
        </Glide>
      )}
    </ScrollView>
  );
  if (!own) return page;
  return (
    <View style={s.fill}>
      {page}
      {swapping && <Picker theme={theme} profile={profile} moves={plan.moves} old={swapping} close={() => swap(undefined)} pick={next => {
        own.change(swapping, next);
        setFresh(next.id);
        expand(next.id);
        swap(undefined);
      }} />}
    </View>
  );
}

const s = StyleSheet.create({
  page: { paddingHorizontal: v3.space.s22, paddingTop: v3.space.s22, paddingBottom: v3.space.s32, gap: v3.space.s12 },
  after: { gap: v3.space.s12 },
  fill: { flex: 1 }, center: { textAlign: 'center' },
  item: { borderBottomWidth: StyleSheet.hairlineWidth },
  hint: { marginBottom: v3.space.s12, alignItems: 'center', paddingHorizontal: v3.space.s14, paddingVertical: v3.space.s14, gap: v3.space.s6 },
  row: { paddingVertical: v3.space.s10, minHeight: v3.size.pt68, flexDirection: 'row', alignItems: 'center', gap: v3.space.s10 },
  choices: { flexDirection: 'row', padding: v3.space.s4, flexWrap: 'wrap' },
  choice: { minWidth: v3.size.pt74, minHeight: v3.size.pt46, flex: 1, paddingVertical: v3.space.s9, justifyContent: 'center', alignItems: 'center' },
});
