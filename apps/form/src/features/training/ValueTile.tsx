// Reps / load tile for the next set (D3 §4.3): the Open Mat stepper field, plus tap-the-value to type a number.
// The steppers stay, so the tap path is never removed. Typing writes only valid values to the draft; an invalid or
// empty entry is held locally, reported through onValidityChange, and reverted on blur. A stepper pressed while
// typing replaces the typed text with the stepped value, so the field always shows the number that will be logged.
import { tokens as v3 } from '../shared/editions.tokens';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import type { Preferences } from '../../api/domain';
import type { Theme } from '../../coreLab/contract';
import { tabular, typeStyles, useEssentialOutline, useTextScale } from '../../variants/a/theme';
import { Icon } from '../shared/icons';
import { FieldError } from '../shared/inline';
import { haptic } from '../shared/motion';
import { PressFeedback } from '../shared/motionPrimitives';
import { L, t, variantTheme } from '../shared/tokens';
import { Txt } from '../shared/ui';
import { TC } from './copy';
import { displayLoad, formatNumber, kgFromDisplay, loadStep } from './model';
import { DOCK_TILES_MAX_FONT_SCALE, maxLoadDisplay, parseLoadEntry, parseRepsEntry, type EntryResult } from './workoutView';

export type ValueTileProps = {
  theme?: Theme;
  kind: 'reps' | 'load';
  /** 'Reps' | `Weight, ${unit}` */
  label: string;
  /** Reps (integer) or kilograms (canonical, whatever unit is shown). */
  value: number;
  unit: Preferences['loadUnit'];
  disabled?: boolean;
  /** Full width (large-text placement in the scroll content). */
  full?: boolean;
  testID: 'a-workout-reps' | 'a-workout-weight';
  /** Valid parsed values only (reps integer, kilograms). */
  onChange: (next: number) => void;
  onValidityChange: (valid: boolean) => void;
  onEditingChange: (editing: boolean) => void;
};

const MAX_REPS = 100;
const MAX_KG = 500;
const workout = variantTheme?.native.workout;

/** Value after one stepper press, or the same value at a bound. Loads step in the shown unit and clamp to 0..500 kg. */
export function steppedValue(kind: ValueTileProps['kind'], value: number, delta: -1 | 1, unit: Preferences['loadUnit']): number {
  if (kind === 'reps') return Math.min(MAX_REPS, Math.max(0, value + delta));
  const shown = displayLoad(value, unit) + delta * loadStep(unit);
  return Math.min(MAX_KG, Math.max(0, kgFromDisplay(Math.max(0, shown), unit)));
}

/** The text the field holds when it opens or is stepped: the plain number in the shown unit. */
const entryText = (kind: ValueTileProps['kind'], value: number, unit: Preferences['loadUnit']): string =>
  (kind === 'reps' ? String(value) : String(displayLoad(value, unit)));

const parseFor = (kind: ValueTileProps['kind'], text: string, unit: Preferences['loadUnit']): EntryResult =>
  (kind === 'reps' ? parseRepsEntry(text) : parseLoadEntry(text, unit));

export function ValueTile({ kind, label, value, unit, disabled, full, testID, onChange, onValidityChange, onEditingChange, theme }: ValueTileProps) {
  const { fontScale, large } = useTextScale();
  const outline = useEssentialOutline();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const editingRef = useRef(false);

  const display = kind === 'reps' ? String(value) : formatNumber(displayLoad(value, unit));
  const noun = kind === 'reps' ? 'reps' : 'weight';
  const downNext = steppedValue(kind, value, -1, unit);
  const upNext = steppedValue(kind, value, 1, unit);
  const atMin = downNext === value;
  const atMax = upNext === value;

  const step = (delta: -1 | 1) => {
    const next = delta < 0 ? downNext : upNext;
    if (next === value) return; // a stepper at its bound does nothing and says nothing
    haptic('selection');
    if (editingRef.current) {
      // Typing: the field must show what is logged. The step replaces whatever was typed (even an entry that was
      // rejected or left empty), so the invalid state and its message are over.
      setText(entryText(kind, next, unit));
      setMessage(null);
      onValidityChange(true);
    }
    onChange(next);
  };

  const startEditing = () => {
    if (disabled) return;
    editingRef.current = true;
    setText(entryText(kind, value, unit));
    setMessage(null);
    setEditing(true);
    onEditingChange(true);
  };

  const finishEditing = () => {
    if (!editingRef.current) return;
    editingRef.current = false;
    // An entry that is not a valid number reverts to the last valid value (the draft already holds it).
    if (!parseFor(kind, text, unit).ok) onValidityChange(true);
    setMessage(null);
    setEditing(false);
    onEditingChange(false);
  };

  const onChangeText = (next: string) => {
    setText(next);
    const result = parseFor(kind, next, unit);
    if (result.ok) {
      setMessage(null);
      onValidityChange(true);
      onChange(result.value);
      return;
    }
    onValidityChange(false);
    if (result.reason === 'empty') setMessage(theme ? TC.entryInvalid : null);
    else if (result.reason === 'range') setMessage(kind === 'reps' ? TC.entryRepsRange : TC.entryLoadRange(maxLoadDisplay(unit), unit));
    else setMessage(TC.entryInvalid);
  };

  const sizing = theme ? s.full : [!large && !full && s.fill, full && s.full];
  const onForest = !theme && !!workout && !disabled;
  const controlInk = theme?.ink ?? (onForest ? workout.ink : t.color.ink);
  const stepStyle = (bound: boolean) => theme ? [s.step, s.liveStep, {
    backgroundColor: bound || disabled ? theme.line : theme.soft, borderRadius: theme.id === 'pace' ? 12 : 24,
  }] : onForest ? [s.step, s.forestStep] : s.step;
  const numberStyle = theme && {
    color: theme.ink, fontFamily: theme.id === 'pace' ? 'BarlowSemiCondensed700' : theme.bold,
  };
  const frame = theme ? [s.liveField, {
    borderRadius: theme.radius, backgroundColor: theme.card,
    borderColor: message ? t.color.error : editing ? theme.ink : theme.line,
  }, outline] : [s.field, onForest && s.forest, outline, editing && s.fieldFocused, message ? s.fieldError : null, disabled && s.fieldDisabled];
  const field = (
    <View testID={testID} style={frame}>
      <Txt role={theme ? 'bodyStrong' : 'meta'} tone="secondary"
        style={theme ? [s.liveLabel, fontScale >= DOCK_TILES_MAX_FONT_SCALE && s.stackedLabel, { color: theme.ink, fontFamily: theme.bold }]
          : onForest ? s.forestSecondary : undefined}>{label}</Txt>
      <View style={theme ? [s.row, s.liveRow] : s.row}>
        <PressFeedback kind="button" testID={`${testID}-decrease`} accessibilityLabel={`Decrease next set ${noun}`}
          disabled={disabled || atMin} onPress={() => step(-1)} style={stepStyle(atMin)}>
          <Icon name="minus" size={L.icon.standard} color={controlInk} />
        </PressFeedback>
        {editing ? (
          <TextInput
            testID={`${testID}-input`}
            value={text}
            onChangeText={onChangeText}
            keyboardType={kind === 'reps' ? 'number-pad' : 'decimal-pad'}
            selectTextOnFocus
            autoFocus
            maxLength={kind === 'reps' ? 3 : 6}
            returnKeyType="done"
            blurOnSubmit
            onSubmitEditing={finishEditing}
            onBlur={finishEditing}
            accessibilityLabel={label}
            selectionColor={theme?.action ?? t.color.action}
            style={theme ? [typeStyles.value, tabular, s.input, numberStyle, s.liveInput]
              : onForest ? [typeStyles.value, tabular, s.input, s.forestNumeral] : [typeStyles.value, tabular, s.input]}
          />
        ) : (
          <Pressable testID={`${testID}-value`} accessibilityRole="button" accessibilityLabel={`${label}, ${display}`}
            accessibilityHint={TC.valueTileHint} disabled={disabled} onPress={startEditing}
            style={({ pressed }) => [s.valueButton, pressed && (theme ? { backgroundColor: theme.soft } : onForest ? s.forestStep : s.valuePressed)]}>
            <Txt role="value" numberOfLines={1} adjustsFontSizeToFit
              style={theme ? [s.valueText, numberStyle] : onForest ? [s.valueText, s.forestNumeral] : s.valueText}>{display}</Txt>
          </Pressable>
        )}
        <PressFeedback kind="button" testID={`${testID}-increase`} accessibilityLabel={`Increase next set ${noun}`}
          disabled={disabled || atMax} onPress={() => step(1)} style={stepStyle(atMax)}>
          <Icon name="plus" size={L.icon.standard} color={controlInk} />
        </PressFeedback>
      </View>
    </View>
  );
  // One stable tree: showing or clearing the error must never remount the field (it would drop focus mid-typing).
  return (
    <View style={sizing}>
      {field}
      {message ? <FieldError message={message} testID={`${testID}-error`} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  full: { alignSelf: 'stretch' },
  liveField: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: v3.space.s6, rowGap: v3.space.s4,
    borderWidth: v3.stroke.outline, padding: v3.space.s3, borderCurve: 'continuous',
  },
  liveLabel: { flexBasis: '32%', flexGrow: 1, paddingLeft: v3.space.s9 },
  stackedLabel: { flexBasis: '100%' },
  liveRow: { flexGrow: 1, flexBasis: 196, maxWidth: '100%' },
  liveStep: { width: v3.size.pt48, height: v3.size.pt48 },
  liveInput: { fontSize: v3.typeSize.pt25, lineHeight: v3.leading.pt32 },
  field: {
    minHeight: L.field.minHeight, borderWidth: t.stroke.control, borderColor: t.color.controlBorder,
    borderRadius: t.radius.field, borderCurve: 'continuous', padding: L.field.padding, backgroundColor: t.color.surface,
    gap: L.field.labelGap,
  },
  forest: { backgroundColor: workout?.fill, borderColor: workout?.controlBorder },
  forestStep: { backgroundColor: workout?.topBar },
  forestSecondary: { color: workout?.secondary },
  forestNumeral: { color: workout?.numeral },
  fieldFocused: { borderWidth: t.stroke.focus, borderColor: workout?.numeral ?? t.color.ink, padding: t.space.s12 },
  fieldError: { borderWidth: t.stroke.focus, borderColor: workout?.error ?? t.color.error, padding: t.space.s12 },
  fieldDisabled: { backgroundColor: t.color.disabledSurface },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: L.field.innerGap },
  step: {
    width: L.field.controlTarget, height: L.field.controlTarget, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection, alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  valueButton: {
    flex: 1, minWidth: L.field.valueMinWidth, minHeight: L.frame.minimumTarget, alignItems: 'center', justifyContent: 'center',
    borderRadius: t.radius.small,
  },
  valuePressed: { backgroundColor: t.color.selection },
  valueText: { textAlign: 'center' },
  input: {
    flex: 1, minWidth: L.field.valueMinWidth, minHeight: L.frame.minimumTarget, textAlign: 'center', color: t.color.ink,
    paddingTop: 0, paddingBottom: 0, paddingLeft: 0, paddingRight: 0,
  },
});
