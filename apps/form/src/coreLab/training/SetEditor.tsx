import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { haptic } from '../../features/shared/motion';
import { displayLoad, kgFromDisplay, loadLabel, loadStep } from '../../features/training/model';
import { maxLoadDisplay, parseLoadEntry, parseRepsEntry } from '../../features/training/workoutView';
import type { Entry, Theme } from '../contract';
import { Action, Type } from '../kit';
import { Tick } from '../pieces/Tick';
import { useStudioFontScale } from '../typeScale';
import type { Unit } from './useSession';

type Field = 'reps' | 'kg';
type Props = {
  theme: Theme; unit: Unit; weighted: boolean; draft: Entry; compact: boolean; preferInline?: boolean;
  update(entry: Entry): void; setUnit(unit: Unit): void; onEditing(editing: boolean): void;
  /** Opens the weight wheel. Without it the weight opens for typing, like reps. */
  onWheel?(): void;
  /** Bumped by the wheel's "Type a number" to open the weight for typing. */
  typeRequest?: number;
  /** The set to compare against, printed beside each value with its short name. */
  reference?: Pick<Entry, 'reps' | 'kg'>;
  referenceLabel?: string;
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

export function SetEditor({
  theme, unit, weighted, draft, update, setUnit, onEditing, compact, preferInline = false, onWheel, typeRequest = 0, reference,
  referenceLabel = 'Last set',
}: Props) {
  const fontScale = useStudioFontScale();
  const [input, setInput] = useState<{ field: Field; text: string } | null>(null);
  const value = (field: Field) => field === 'kg' ? displayLoad(draft.kg, unit) : draft.reps;
  const type = (field: Field) => { setInput({ field, text: String(value(field)) }); onEditing(true); };
  useEffect(() => {
    if (typeRequest > 0) type('kg');
    // Only a new request opens the field. Later edits to the draft must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeRequest]);
  const setField = (field: Field, n: number) => update({ ...draft, [field]: n });
  const numberStyle = [s.value, { color: theme.ink, fontFamily: theme.id === 'pace' ? v3.font.figure : theme.bold }];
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
    const before = reference && fontScale <= 1.15 ? (reps ? reference.reps : displayLoad(reference.kg, unit)) : null;
    const change = before === null ? 0 : Math.round((shown - before) * 2) / 2;
    return (
      <View style={[stacked ? s.stack : s.row, stackWeight && s.largeLoad, compact && !stacked && s.rowCompact, reflow && s.wrapRow,
        !reps && { borderTopWidth: v3.stroke.line, borderColor: theme.line }]}>
        <View style={[s.labelBlock, reflow && s.wrapLabel]}>
          <View style={[s.label, stackWeight && s.largeLoadLabel]}>
            <Type theme={theme} role="strong">{reps ? 'Reps' : 'Weight'}</Type>
            {!reps && (
              <Pressable accessibilityRole="button" accessibilityLabel={`Weight in ${unit}. Switch to ${other}`}
                onPress={() => setUnit(other)} style={({ pressed }) => [s.unit, pressed && { backgroundColor: theme.soft }]}>
                <Type theme={theme} role="strong" color={theme.action}>{unit}</Type>
                <Icon name="chevrons-left-right" size={16} color={theme.action} />
              </Pressable>
            )}
          </View>
          {before !== null && (
            <View style={s.reference} accessible
              accessibilityLabel={`${referenceLabel}, ${before}${reps ? '' : ` ${unit}`}${change ? `. Now ${change > 0 ? 'up' : 'down'} ${Math.abs(change)}` : ''}`}>
              <Text style={[s.referenceText, { color: theme.muted, fontFamily: theme.body }]}>{referenceLabel}</Text>
              <Text style={[s.referenceValue, { color: theme.ink, fontFamily: v3.font.figure }]}>{before}</Text>
              {change !== 0 && (
                <Text style={[s.referenceValue, { color: theme.accent, fontFamily: v3.font.figure }]}>
                  {`${change > 0 ? '+' : '−'}${Math.abs(change)}`}
                </Text>
              )}
            </View>
          )}
        </View>
        <View style={[s.stepper, controls]}>
          <Adjust theme={theme} compact={compact} add={false} noun={noun} onPress={() => step(-1)} disabled={shown <= (reps ? 1 : 0)} />
          <Pressable accessibilityRole="button" accessibilityLabel={reps ? `${shown} reps` : `Weight, ${shown} ${unit}`}
            accessibilityHint={!reps && onWheel ? 'Opens the weight wheel' : 'Type a number'}
            onPress={() => !reps && onWheel ? onWheel() : type(field)}
            style={({ pressed }) => [s.number, compact && s.numberCompact, pressed && { backgroundColor: theme.soft }]}>
            {theme.id === 'grove' ? <Tick value={shown}><Text style={[...numberStyle, compact && s.valueCompact]}>{shown}</Text></Tick>
              : <Text style={[...numberStyle, compact && s.valueCompact]}>{shown}</Text>}
          </Pressable>
          <Adjust theme={theme} compact={compact} add noun={noun} onPress={() => step(1)} disabled={draft[field] >= (reps ? 100 : 500)} />
        </View>
      </View>
    );
  }

  return (
    <View>
      {row('reps')}
      {weighted ? row('kg') : theme.id === 'grove' && (
        <View style={[s.bodyWeight, { borderColor: theme.line }]} accessible accessibilityLabel="Weight, body weight">
          <Type theme={theme} role="strong">Weight</Type>
          <Type theme={theme} role="strong" color={theme.muted}>Body weight</Type>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  editor: { gap: v3.space.s8 },
  fieldLabel: { flexDirection: 'row', flexWrap: 'wrap', columnGap: v3.space.s8, alignItems: 'center', justifyContent: 'space-between' },
  input: { minHeight: v3.size.pt60, padding: v3.space.s8, borderWidth: v3.stroke.focus },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: v3.size.pt60, columnGap: v3.space.s4, justifyContent: 'space-between' },
  bodyWeight: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: v3.space.s8,
    minHeight: v3.size.touchMinimum, borderTopWidth: v3.stroke.line },
  rowCompact: { minHeight: v3.size.pt48 },
  stack: { paddingVertical: v3.space.s8, gap: v3.space.s4 },
  wrapRow: { flexWrap: 'wrap', paddingVertical: v3.space.s4, rowGap: v3.space.s2 },
  largeLoad: { paddingVertical: v3.space.s4, gap: v3.space.s2 },
  largeLoadLabel: { justifyContent: 'space-between' },
  wrapLabel: { flexBasis: '42%', flexGrow: 1 },
  wrapStepper: { minWidth: `${v3.percent.p56}%` as const, maxWidth: '100%', flexGrow: 1 },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  inline: { width: `${v3.percent.p60}%` as const, maxWidth: v3.size.pt222 },
  inlineCompact: { width: `${v3.percent.p57}%` as const },
  labelBlock: { flexShrink: 1 },
  label: { flexShrink: 1, alignItems: 'center', flexDirection: 'row', gap: v3.space.s4, flexWrap: 'wrap' },
  reference: { flexDirection: 'row', alignItems: 'baseline', gap: v3.space.s5, marginTop: -v3.space.s4 },
  referenceText: { fontSize: v3.typeSize.pt14, lineHeight: v3.leading.pt18 },
  referenceValue: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt20, fontVariant: ['tabular-nums'] },
  unit: { minHeight: v3.size.touchMinimum, minWidth: v3.size.touchMinimum, borderRadius: v3.radius.r8, gap: v3.space.s4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  adjust: { width: v3.size.pt52, height: v3.size.pt52, justifyContent: 'center', alignItems: 'center' },
  adjustCompact: { width: v3.size.touchMinimum, height: v3.size.touchMinimum },
  number: { flexGrow: 1, flexShrink: 1, minWidth: v3.size.touchMinimum, minHeight: v3.size.pt52, justifyContent: 'center', alignItems: 'stretch', borderRadius: v3.radius.r12 },
  numberCompact: { minHeight: v3.size.touchMinimum },
  value: { fontSize: v3.typeSize.pt32, lineHeight: v3.leading.pt40, fontVariant: ['tabular-nums'], textAlign: 'center' },
  valueCompact: { fontSize: v3.typeSize.pt27, lineHeight: v3.leading.pt34 },
});
