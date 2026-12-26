import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../../features/shared/icons';
import type { Theme } from '../contract';
import { Type } from '../kit';
import { SetEditor } from '../training/SetEditor';
import { countLabel } from './model';

export const PRACTICE_REPS = 8;
const exampleReps = 6;

type Sample = { theme: Theme; reps: number };

export function Practice({ theme, reps, confirmed, typing, change, onEditing, undo }: Sample & {
  confirmed: boolean; typing: boolean; change(reps: number): void; onEditing(editing: boolean): void; undo(): void;
}) {
  const { width, height } = useWindowDimensions();
  if (confirmed) return (
    <View style={[s.receipt, { backgroundColor: theme.soft, borderRadius: theme.radius }]}>
      <View style={s.result} accessibilityLiveRegion="polite" aria-live="polite">
        <Icon name="circle-check" color={theme.action} size={24} />
        <Type theme={theme} role="strong" style={s.shrink}>Squat · {countLabel(reps, 'rep')}</Type>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Undo set" testID="intake-undo-set"
        onPress={undo} style={({ pressed }) => [s.undo, pressed && s.pressed]}>
        <Icon name="undo-2" size={20} color={theme.action} />
        <Type theme={theme} role="strong" color={theme.action}>Undo set</Type>
      </Pressable>
    </View>
  );

  return (
    <View style={[s.practice, theme.id === 'pace' ? s.open : { borderColor: theme.line }]}>
      {!typing && <View style={s.summary}>
        <Type theme={theme} role="title">Squat</Type>
        <Type theme={theme} color={theme.muted}>Target  {PRACTICE_REPS} reps</Type>
      </View>}
      <SetEditor theme={theme} draft={{ moveId: 'squat', kg: 0, reps }} weighted={false} unit="lb"
        compact={height < 640 || width < 360}
        setUnit={() => {}} update={entry => change(entry.reps)} onEditing={onEditing} />
      {!typing && <Type theme={theme} role="caption" color={theme.muted}>No exercise needed. This set won’t be saved.</Type>}
    </View>
  );
}

export function SampleHistory({ theme, reps }: Sample) {
  const [expanded, setExpanded] = useState(false);
  const scale = Math.max(reps, exampleReps);
  const difference = reps - exampleReps;
  return (
    <View style={s.example}>
      <Type theme={theme} role="strong">Squat · Sample history</Type>
      {[{ title: 'Example set', value: exampleReps }, { title: 'Practice set', value: reps }].map(({ title, value }) => (
        <View key={title} style={s.exampleRow}>
          <View style={s.summary}>
            <Type theme={theme}>{title}</Type>
            <Type theme={theme} role="strong">{countLabel(value, 'rep')}</Type>
          </View>
          <View style={[s.bar, { backgroundColor: theme.line }]}>
            <View style={[s.block, { backgroundColor: theme.action, width: `${100 * value / scale}%` }]} />
          </View>
        </View>
      ))}
      <Type theme={theme}>{difference === 0 ? 'Both sets have the same rep count.'
        : `Your practice set has ${Math.abs(difference)} ${difference > 0 ? 'more' : 'fewer'} ${Math.abs(difference) === 1 ? 'rep' : 'reps'}.`}</Type>
      <Pressable accessibilityRole="button" accessibilityLabel="What goes in Progress?" accessibilityState={{ expanded }} aria-expanded={expanded}
        onPress={() => setExpanded(!expanded)} style={({ pressed }) => [s.explain, pressed && s.pressed]}>
        <Type theme={theme} role="strong" color={theme.action} style={s.shrink}>What goes in Progress?</Type>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={theme.action} />
      </Pressable>
      {expanded && <Type theme={theme}>After you save a workout, open Progress to compare sets of the same movement at the same weight.</Type>}
    </View>
  );
}

const s = StyleSheet.create({
  practice: { gap: v3.space.s8, borderTopWidth: v3.stroke.line, paddingTop: v3.space.s12 },
  open: { borderTopWidth: 0 },
  shrink: { flexShrink: 1 },
  receipt: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: v3.space.s16, paddingVertical: v3.space.s8, columnGap: v3.space.s8 },
  result: { flexDirection: 'row', gap: v3.space.s8, alignItems: 'center', maxWidth: '100%' },
  undo: { minHeight: v3.size.pt48, flexDirection: 'row', alignItems: 'center', gap: v3.space.s6 },
  explain: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: v3.size.pt48, gap: v3.space.s8 },
  pressed: { opacity: v3.alpha.a70 },
  example: { gap: v3.space.s16 },
  exampleRow: { gap: v3.space.s8 },
  summary: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: v3.space.s8 },
  bar: { height: v3.size.pt12, borderRadius: v3.radius.r4 },
  block: { height: '100%', borderRadius: v3.radius.r4 },
});
