import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { haptic } from '../../features/shared/motion';
import { displayLoad, kgFromDisplay, loadLabel, loadStep } from '../../features/training/model';
import { maxLoadDisplay, parseLoadEntry, parseRepsEntry } from '../../features/training/workoutView';
import type { Entry, Theme } from '../contract';
import { Action, Type } from '../kit';
import { useStudioFontScale } from '../typeScale';
import type { Unit } from './useSession';

type Field = 'reps' | 'kg';
type Props = {
  theme: Theme; unit: Unit; weighted: boolean; draft: Entry; compact: boolean; preferInline?: boolean;
  update(entry: Entry): void; setUnit(unit: Unit): void; onEditing(editing: boolean): void;
};

function Adjust({ theme, add, noun, disabled, compact, onPress }: {
  theme: Theme; add: boolean; noun: string; disabled: boolean; compact: boolean; onPress(): void;
}) {
  return (
    <Pressable accessibilityLabel={`${add ? 'Increase' : 'Decrease'} ${noun}`} accessibilityRole="button"
      accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.adjust, compact && s.adjustCompact, {
        borderRadius: theme.id === 'pace' ? 14 : 28,
        backgroundColor: pressed || disabled ? theme.line : theme.soft,
        opacity: pressed ? 0.72 : 1,
      }]}>
      <Icon name={add ? 'plus' : 'minus'} size={26} color={disabled ? theme.muted : theme.ink} />
    </Pressable>
  );
}

export function SetEditor({ theme, unit, weighted, draft, update, setUnit, onEditing, compact, preferInline = false }: Props) {
  const fontScale = useStudioFontScale();
  const [input, setInput] = useState<{ field: Field; text: string } | null>(null);
  const value = (field: Field) => field === 'kg' ? displayLoad(draft.kg, unit) : draft.reps;
  const setField = (field: Field, n: number) => update({ ...draft, [field]: n });
  const numberStyle = [s.value, { color: theme.ink, fontFamily: theme.id === 'pace' ? 'BarlowSemiCondensed700' : theme.bold }];
  const close = () => { setInput(null); onEditing(false); };
  if (input) {
    const reps = input.field === 'reps';
    const label = reps ? 'Reps' : `Weight in ${unit}`;
    const companion = reps ? loadLabel(draft.kg, unit) : `${draft.reps} ${draft.reps === 1 ? 'rep' : 'reps'}`;
    const parsed = reps ? parseRepsEntry(input.text) : parseLoadEntry(input.text, unit);
    // Match V3's half-unit display precision so typed loads never silently round.
    const typed = Number(input.text.replace(',', '.'));
    const unchanged = typed === value(input.field);
    const valid = parsed.ok && (reps ? parsed.value >= 1 : Number.isInteger(typed * 2));
    const apply = () => {
      if (!parsed.ok || !valid) return;
      if (!unchanged) setField(input.field, parsed.value);
      close();
    };
    const error = reps ? 'Enter a whole number from 1 to 100.' : `Use whole or half units from 0 to ${maxLoadDisplay(unit)} ${unit}.`;
    return (
      <View style={s.editor}>
        <View style={s.fieldLabel}>
          <Type theme={theme} role="strong">{label}</Type>
          {weighted && <Type theme={theme} color={theme.muted}>{companion}</Type>}
        </View>
        <TextInput autoFocus selectTextOnFocus value={input.text} onChangeText={text => setInput({ ...input, text })}
          accessibilityLabel={label} keyboardType={reps ? 'number-pad' : 'decimal-pad'} returnKeyType="done"
          accessibilityHint={valid ? undefined : error}
          onSubmitEditing={apply} style={[...numberStyle, s.input, { borderColor: theme.ink, borderRadius: theme.radius }]} />
        {!valid && <Type theme={theme} color={theme.muted} role="caption">{error}</Type>}
        <Action theme={theme} label="Done" onPress={apply} disabled={!valid} hint={valid ? undefined : error} />
        <Action theme={theme} label="Cancel" kind="quiet" onPress={close} />
      </View>
    );
  }

  function row(field: Field) {
    const reps = field === 'reps';
    const noun = reps ? 'reps' : 'weight';
    const shown = value(field);
    const step = (direction: 1 | -1) => {
      const next = reps ? Math.max(1, Math.min(100, shown + direction))
        : Math.max(0, Math.min(500, kgFromDisplay(shown + direction * loadStep(unit), unit)));
      setField(field, next);
      haptic('selection');
    };
    const other = unit === 'lb' ? 'kg' : 'lb';
    // At large type the decimal part of the next weight must not move either button.
    const stackWeight = !reps && fontScale > 1.35;
    const reflow = !stackWeight && (preferInline || (weighted && fontScale > 1.15));
    const stacked = stackWeight || (!reflow && (fontScale > 1.15 || shown >= 100));
    const controls = reflow ? s.wrapStepper : stacked ? null : [s.inline, compact && s.inlineCompact];
    return (
      <View style={[stacked ? s.stack : s.row, stackWeight && s.largeLoad, compact && !stacked && s.rowCompact, reflow && s.wrapRow,
        !reps && { borderTopWidth: 1, borderColor: theme.line }]}>
        <View style={[s.label, reflow && s.wrapLabel, stackWeight && s.largeLoadLabel]}>
          <Type theme={theme} role="strong">{reps ? 'Reps' : 'Weight'}</Type>
          {!reps && (
            <Pressable accessibilityRole="button" accessibilityLabel={`Weight in ${unit}. Switch to ${other}`}
              onPress={() => setUnit(other)} style={({ pressed }) => [s.unit, pressed && { backgroundColor: theme.soft }]}>
              <Type theme={theme} role="strong" color={theme.action}>{unit}</Type>
              <Icon name="chevrons-left-right" size={16} color={theme.action} />
            </Pressable>
          )}
        </View>
        <View style={[s.stepper, controls]}>
          <Adjust theme={theme} compact={compact} add={false} noun={noun} onPress={() => step(-1)} disabled={shown <= (reps ? 1 : 0)} />
          <Pressable accessibilityRole="button" accessibilityLabel={reps ? `${shown} reps` : `Weight, ${shown} ${unit}`}
            accessibilityHint="Type a number" onPress={() => { setInput({ field, text: String(shown) }); onEditing(true); }}
            style={({ pressed }) => [s.number, compact && s.numberCompact, pressed && { backgroundColor: theme.soft }]}>
            <Text style={[...numberStyle, compact && s.valueCompact]}>{shown}</Text>
          </Pressable>
          <Adjust theme={theme} compact={compact} add noun={noun} onPress={() => step(1)} disabled={draft[field] >= (reps ? 100 : 500)} />
        </View>
      </View>
    );
  }

  return (
    <View>
      {row('reps')}
      {weighted && row('kg')}
    </View>
  );
}

const s = StyleSheet.create({
  editor: { gap: 8 },
  fieldLabel: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, alignItems: 'center', justifyContent: 'space-between' },
  input: { minHeight: 60, padding: 8, borderWidth: 2 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60, columnGap: 4, justifyContent: 'space-between' },
  rowCompact: { minHeight: 48 },
  stack: { paddingVertical: 8, gap: 4 },
  wrapRow: { flexWrap: 'wrap', paddingVertical: 4, rowGap: 2 },
  largeLoad: { paddingVertical: 4, gap: 2 },
  largeLoadLabel: { justifyContent: 'space-between' },
  wrapLabel: { flexBasis: '42%', flexGrow: 1 },
  wrapStepper: { minWidth: '56%', maxWidth: '100%', flexGrow: 1 },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  inline: { width: '60%', maxWidth: 222 },
  inlineCompact: { width: '57%' },
  label: { flexShrink: 1, alignItems: 'center', flexDirection: 'row', gap: 4, flexWrap: 'wrap' },
  unit: { minHeight: 44, minWidth: 44, borderRadius: 8, gap: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  adjust: { width: 52, height: 52, justifyContent: 'center', alignItems: 'center' },
  adjustCompact: { width: 44, height: 44 },
  number: { flexGrow: 1, flexShrink: 1, minWidth: 44, minHeight: 52, justifyContent: 'center', alignItems: 'stretch', borderRadius: 12 },
  numberCompact: { minHeight: 44 },
  value: { fontSize: 32, lineHeight: 40, fontVariant: ['tabular-nums'], textAlign: 'center' },
  valueCompact: { fontSize: 27, lineHeight: 34 },
});
