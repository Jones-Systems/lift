import { tokens as v3 } from '../../features/shared/editions.tokens';
import { PlannedGrip } from '../athlete/PlannedGrip';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { shortDay } from '../../features/onboarding/v3/weekPlacement';
import { Icon, type IconName } from '../../features/shared/icons';
import { PaperFigure } from '../../features/shared/illustration';
import { loadLabel } from '../../features/training/model';
import type { Plan, Profile, Theme } from '../contract';
import { Type } from '../kit';
import { useStudioFontScale } from '../typeScale';
import { Choices, LinkRow } from './Choices';
import {
  areas, comingWeek, countLabel, dayNames, equipment, experience, goals, optionTitle, workoutSize, type Question,
} from './model';
import { WeekStrip } from './Week';

type SummaryProps = { theme: Theme; profile: Profile; plan: Plan };

export type EditTarget = Question | 'name' | 'week';

export function Review({ profile, theme, plan, today, edit, openBody, openAccount, quick }: SummaryProps & {
  today: Date;
  quick: boolean;
  edit(step: EditTarget): void;
  openBody(): void;
  openAccount(): void;
}) {
  const setup = optionTitle(equipment, profile.equipment);
  const large = useStudioFontScale() > 1.8;
  const rows: { step: EditTarget; label: string; text: string; icon: IconName }[] = [
    { step: 'week', label: 'Schedule', text: dayNames(profile.days, today), icon: 'calendar-days' },
    { step: 'minutes', label: 'Per workout', text: `${profile.minutes} min`, icon: 'clock' },
    { step: 'equipment', label: 'Equipment', text: profile.equipment === 'bodyweight' ? setup : `${setup} · ${profile.unit}`, icon: 'dumbbell' },
    { step: 'goal', label: 'Focus', text: optionTitle(goals, profile.goal), icon: 'target' },
    { step: 'experience', label: 'Experience', text: optionTitle(experience, profile.experience), icon: 'footprints' },
    { step: 'avoid', label: 'Work around', text: optionTitle(areas, profile.avoid), icon: 'person-standing' },
    { step: 'name', label: 'Nickname', text: profile.name.trim() || 'No nickname', icon: 'user' },
  ];
  return (
    <View style={quick && s.quick}>
      {profile.avoid !== 'pause' && plan.moves.length > 0 && (
        <View style={s.summary}>
          <Type theme={theme} role="title" style={large && s.planTitle}>{plan.name}</Type>
          <Type theme={theme} color={theme.muted}>{workoutSize(plan)}</Type>
        </View>
      )}
      {rows.map(row => (
        <LinkRow key={row.step} theme={theme} title={row.label} text={row.text} action="Edit" planRow
          icon={theme.id === 'dawn' ? row.icon : undefined}
          onPress={() => edit(row.step)} testID={`intake-edit-${row.step}`} />
      ))}
      <LinkRow theme={theme} title="Explore measurements" text="Optional preview" icon="ruler"
        testID="intake-open-body" planRow onPress={openBody} />
      <LinkRow theme={theme} title="Account options" icon="user-round" testID="intake-open-account"
        planRow onPress={openAccount} />
    </View>
  );
}

export function PlanDetails({ theme, profile, plan, today }: SummaryProps & { today: Date }) {
  const first = comingWeek(today).find(({ day }) => profile.days.includes(day));
  const weighted = plan.moves.some(move => move.kg > 0 && move.weighted);
  const reason = weighted || profile.equipment === 'bodyweight' || profile.experience === 'new' ? plan.reason
    : 'The first workout starts without added weight.';
  return (
    <View style={s.details}>
      <Type theme={theme}>{reason}</Type>
      {first && <Type theme={theme} role="strong">First planned day · {shortDay(first.date)}</Type>}
      <WeekStrip theme={theme} profile={profile} today={today} />
    </View>
  );
}

export type Aim = 'none' | 'first' | 'week';

export function WeeklyAim({ theme, days, aim, change, reveal }: {
  theme: Theme; days: number; aim: Aim; change(aim: Aim): void; reveal(): void;
}) {
  const [expanded, setExpanded] = useState(false);
  const label = aim === 'none' ? 'Set a weekly aim' : `Aim for ${countLabel(aim === 'first' ? 1 : days, 'workout')} in the next seven days.`;
  return (
    <View style={s.details}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded }} aria-expanded={expanded}
        testID="intake-aim" onPress={() => setExpanded(!expanded)}
        style={({ pressed }) => [s.aim, pressed && { backgroundColor: theme.soft }]}>
        <Type theme={theme} role="strong" color={theme.action} style={s.label}>{label}</Type>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={theme.action} />
      </Pressable>
      {expanded && <View onLayout={reveal} style={s.details}>
        <Type theme={theme} color={theme.muted}>An optional aim for the next seven days. Your schedule stays the same.</Type>
        <Choices<Aim> theme={theme} testID="aim" label="Weekly aim" value={aim} change={change} options={[
          { value: 'first', title: 'Start with one' },
          { value: 'week', title: `Aim for ${countLabel(days, 'workout')}` },
          { value: 'none', title: 'No aim' },
        ]} />
      </View>}
    </View>
  );
}

export function Movements({ theme, plan, profile }: SummaryProps) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const fontScale = useStudioFontScale();
  return (
    <View style={s.moves}>
      {plan.moves.map((move, index) => {
        const open = expanded === move.id;
        const weight = move.weighted && move.kg > 0 ? loadLabel(move.kg, profile.unit) : 'No added weight';
        const target = `${countLabel(move.sets, 'set')} of ${move.reps} reps`;
        return (
          <View key={move.id} style={{ borderColor: theme.line, borderBottomWidth: v3.stroke.line }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open}
              accessibilityLabel={`${move.name}, ${target}, ${weight}`} testID={`intake-move-${index}`}
              accessibilityHint={open ? 'Hide movement cue' : 'Show movement cue'}
              onPress={() => setExpanded(open ? null : move.id)}
              style={({ pressed }) => [s.row, pressed && { backgroundColor: theme.soft }]}>
              {fontScale <= 1.25 && <Type theme={theme} role="strong" color={theme.action}
                style={[s.ordinal, { fontFamily: theme.id === 'pace' ? 'BarlowSemiCondensed700' : theme.display }]}>
                {index + 1}
              </Type>}
              <View style={s.main}>
                <Type theme={theme} role="strong">{move.name}</Type>
                <Type theme={theme} color={theme.muted}>{target}{move.weighted ? ` · ${weight}` : ''}</Type>
              </View>
              <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={theme.action} />
            </Pressable>
            {open && <View style={[s.cue, fontScale > 1.25 && s.stacked]}>
              <PlannedGrip move={move}>
                <PaperFigure movement={move.movement} size={104} decorative />
              </PlannedGrip>
              <Type theme={theme} style={s.hint}>{move.cue}</Type>
            </View>}
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  quick: { flexGrow: 1 },
  summary: { gap: v3.space.s4, marginBottom: v3.space.s8 },
  planTitle: { fontSize: v3.typeSize.pt23, lineHeight: v3.leading.pt28 },
  details: { gap: v3.space.s12 },
  label: { flex: 1 },
  aim: { minHeight: v3.size.pt48, flexDirection: 'row', gap: v3.space.s12, alignItems: 'center' },
  moves: { gap: v3.space.s4 },
  row: { minHeight: v3.size.pt60, paddingVertical: v3.space.s12, flexDirection: 'row', alignItems: 'center', gap: v3.space.s12 },
  ordinal: { fontSize: v3.typeSize.pt24, lineHeight: v3.leading.pt30, fontVariant: ['tabular-nums'], minWidth: v3.size.pt20 },
  main: { flex: 1, gap: v3.space.s2 },
  cue: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, paddingBottom: v3.space.s16 },
  stacked: { flexDirection: 'column-reverse', alignItems: 'flex-start' },
  hint: { flexShrink: 1 },
});
