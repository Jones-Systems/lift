// Reps / load tile for the next set (D3 §4.3): the Open Mat stepper field, plus tap-the-value to type a number.
// The steppers stay, so the tap path is never removed. Typing writes only valid values to the draft; an invalid entry
// is held locally and reported through onValidityChange.
//
// A typed entry is never thrown away behind the lifter's back (FPL-11). Leaving the field with an entry that is not
// a valid number keeps it on the tile: the tile shows exactly what was typed with an error ring and the inline
// message, Confirm stays blocked, and one tap on the value reopens the field with the typed text. One tap on the
// reset chip (or any stepper press) puts the last valid value back. Only an empty entry reverts on blur: there is
// nothing typed to lose. A stepper pressed while typing replaces the typed text with the stepped value, so the
// field always shows the number that will be logged.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import type { Preferences } from '../../api/domain';
import { tabular, typeStyles, useEssentialOutline, useTextScale } from '../../variants/a/theme';
import { Icon } from '../shared/icons';
import { FieldError } from '../shared/inline';
import { fadeTiming, haptic, motionDistance, motionDuration, springConfig } from '../shared/motion';
import { PressFeedback } from '../shared/motionPrimitives';
import { useReduceMotion } from '../shared/motionProvider';
import { focusAccessibility } from '../shared/shellChrome';
import { L, t, variantTheme } from '../shared/tokens';
import { Txt } from '../shared/ui';
import { TC } from './copy';
import { displayLoad, formatNumber, kgFromDisplay, loadStep } from './model';
import { maxLoadDisplay, parseLoadEntry, parseRepsEntry, type EntryResult } from './workoutView';

export type ValueTileProps = {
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
  /**
   * The draft this tile edits (the focused occurrence id). When it changes, a held entry or an open field belongs to
   * the previous draft: it is dropped and the tile reports itself valid and not editing.
   */
  resetKey?: string;
  /**
   * Gallery and tests only: mount holding this typed entry, as if the lifter had just left the field with it. An entry
   * that parses (or is empty) is ignored.
   */
  initialHeld?: string;
  /** Valid parsed values only (reps integer, kilograms). */
  onChange: (next: number) => void;
  onValidityChange: (valid: boolean) => void;
  onEditingChange: (editing: boolean) => void;
};

const MAX_REPS = 100;
const MAX_KG = 500;
const workout = variantTheme?.native.workout;
/** The reset chip sits in the label line; its touch area reaches the minimum target without growing the tile. */
const RESET_SLOP = { top: t.space.s12, bottom: t.space.s8, left: t.space.s8, right: t.space.s8 } as const;

/** Value after one stepper press, or the same value at a bound. Loads step in the shown unit and clamp to 0..500 kg. */
export function steppedValue(kind: ValueTileProps['kind'], value: number, delta: -1 | 1, unit: Preferences['loadUnit']): number {
  if (kind === 'reps') return Math.min(MAX_REPS, Math.max(0, value + delta));
  const shown = displayLoad(value, unit) + delta * loadStep(unit);
  return Math.min(MAX_KG, Math.max(0, kgFromDisplay(Math.max(0, shown), unit)));
}

/**
 * The haptic for one real stepper change. A step that lands on a bound is a firmer detent (`light`) so the end stop
 * can be felt; every other step is a `selection` tick. Same-direction taps closer together than the press duration
 * get no second tick (a hammered button never smears the motor); a change of direction always ticks.
 */
export function stepperHaptic(landsOnBound: boolean, delta: -1 | 1, now: number, last: { at: number; delta: -1 | 1 } | null): 'selection' | 'light' | null {
  if (last && last.delta === delta && now - last.at < motionDuration.press) return null;
  return landsOnBound ? 'light' : 'selection';
}

/** The text the field holds when it opens or is stepped: the plain number in the shown unit. */
const entryText = (kind: ValueTileProps['kind'], value: number, unit: Preferences['loadUnit']): string =>
  (kind === 'reps' ? String(value) : String(displayLoad(value, unit)));

const parseFor = (kind: ValueTileProps['kind'], text: string, unit: Preferences['loadUnit']): EntryResult =>
  (kind === 'reps' ? parseRepsEntry(text) : parseLoadEntry(text, unit));

/** The inline message for an entry, or null when there is nothing to fix (valid or empty). */
function entryMessage(kind: ValueTileProps['kind'], text: string, unit: Preferences['loadUnit']): string | null {
  const result = parseFor(kind, text, unit);
  if (result.ok || result.reason === 'empty') return null;
  if (result.reason === 'range') return kind === 'reps' ? TC.entryRepsRange : TC.entryLoadRange(maxLoadDisplay(unit), unit);
  return TC.entryInvalid;
}

export function ValueTile({ kind, label, value, unit, disabled, full, testID, resetKey, initialHeld, onChange, onValidityChange, onEditingChange }: ValueTileProps) {
  const { large } = useTextScale();
  const outline = useEssentialOutline();
  const reduce = useReduceMotion();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const seeded = initialHeld !== undefined && !disabled ? entryMessage(kind, initialHeld, unit) : null;
  const [message, setMessage] = useState<string | null>(seeded);
  /** An invalid entry the lifter left the field with: shown on the tile until it is fixed or reset. */
  const [held, setHeld] = useState<string | null>(seeded === null ? null : initialHeld ?? null);
  const editingRef = useRef(false);
  const invalidRef = useRef(seeded !== null);
  const lastTick = useRef<{ at: number; delta: -1 | 1 } | null>(null);
  const valueRef = useRef<View>(null);
  const callbacks = useRef({ onValidityChange, onEditingChange });
  callbacks.current = { onValidityChange, onEditingChange };

  const report = (valid: boolean) => {
    invalidRef.current = !valid;
    onValidityChange(valid);
  };

  const display = kind === 'reps' ? String(value) : formatNumber(displayLoad(value, unit));
  const noun = kind === 'reps' ? 'reps' : 'weight';
  const downNext = steppedValue(kind, value, -1, unit);
  const upNext = steppedValue(kind, value, 1, unit);
  const atMin = downNext === value;
  const atMax = upNext === value;

  // A new draft (another movement) drops whatever this tile was holding for the previous one.
  const seenKey = useRef(resetKey);
  useEffect(() => {
    if (seenKey.current === resetKey) return;
    seenKey.current = resetKey;
    const wasEditing = editingRef.current;
    editingRef.current = false;
    setEditing(false);
    setHeld(null);
    setMessage(null);
    if (invalidRef.current) { invalidRef.current = false; callbacks.current.onValidityChange(true); }
    if (wasEditing) callbacks.current.onEditingChange(false);
  }, [resetKey]);
  // A seeded entry is reported like a typed one.
  useEffect(() => {
    if (invalidRef.current) callbacks.current.onValidityChange(false);
  }, []);
  // An unmounted tile (the tiles moving between the dock and the page) must not leave Confirm blocked.
  useEffect(() => () => {
    if (invalidRef.current) callbacks.current.onValidityChange(true);
    if (editingRef.current) callbacks.current.onEditingChange(false);
  }, []);

  // The numeral ticks a few points in the direction of a step (none under Reduce Motion).
  const tick = useSharedValue(0);
  const tickStyle = useAnimatedStyle(() => ({ transform: [{ translateY: tick.value }] }));
  // One ring for focus and error, faded rather than snapped; the field's own border and padding never change.
  const ring = useSharedValue(0);
  const ringOn = editing || message !== null;
  useEffect(() => { ring.value = withTiming(ringOn ? 1 : 0, fadeTiming(reduce, motionDuration.quick)); }, [ringOn, reduce, ring]);
  const ringStyle = useAnimatedStyle(() => ({ opacity: ring.value }));

  const step = (delta: -1 | 1) => {
    const next = delta < 0 ? downNext : upNext;
    if (next === value) return; // a stepper at its bound does nothing and says nothing
    const now = Date.now();
    const intent = stepperHaptic(steppedValue(kind, next, delta, unit) === next, delta, now, lastTick.current);
    lastTick.current = { at: now, delta };
    if (intent) haptic(intent);
    if (!reduce) {
      tick.value = delta * motionDistance.valueTick;
      tick.value = withSpring(0, springConfig('snappy', reduce));
    }
    if (editingRef.current || held !== null) {
      // The field must show what is logged. The step replaces whatever was typed (even an entry that was rejected,
      // held or left empty), so the invalid state and its message are over.
      if (editingRef.current) setText(entryText(kind, next, unit));
      setHeld(null);
      setMessage(null);
      report(true);
    }
    onChange(next);
  };

  /** Puts the last valid value back: the typed entry (open or held) and its message are gone, Confirm is free again. */
  const reset = () => {
    haptic('selection');
    setMessage(null);
    report(true);
    if (editingRef.current) {
      setText(entryText(kind, value, unit));
      return;
    }
    setHeld(null);
    // The chip that was pressed is gone: VoiceOver lands on the value it restored.
    focusAccessibility(valueRef);
  };

  const startEditing = () => {
    if (disabled) return;
    editingRef.current = true;
    if (held !== null) {
      // Reopen with exactly what was typed; the message (and the invalid report) still stand.
      setText(held);
      setHeld(null);
    } else {
      setText(entryText(kind, value, unit));
      setMessage(null);
    }
    setEditing(true);
    onEditingChange(true);
  };

  const finishEditing = () => {
    if (!editingRef.current) return;
    editingRef.current = false;
    const result = parseFor(kind, text, unit);
    if (!result.ok && result.reason === 'empty') {
      // Nothing was typed, so nothing is lost: the tile shows the last valid value (the draft already holds it).
      setMessage(null);
      report(true);
    } else if (!result.ok) {
      setHeld(text); // keep the typed entry, its message and the invalid report
    }
    setEditing(false);
    onEditingChange(false);
  };

  const onChangeText = (next: string) => {
    setText(next);
    const result = parseFor(kind, next, unit);
    if (result.ok) {
      setMessage(null);
      report(true);
      onChange(result.value);
      return;
    }
    report(false);
    setMessage(entryMessage(kind, next, unit));
  };

  const sizing = [!large && !full && s.fill, full && s.full];
  const onForest = !!workout && !disabled;
  const controlInk = onForest ? workout.ink : t.color.ink;
  const errorInk = onForest ? workout.error : t.color.error;
  const ringColor = message !== null ? errorInk : onForest ? workout.numeral : t.color.ink;
  const shown = held ?? display;
  const valueLabel = held === null ? `${label}, ${display}` : `${label}, ${held}. ${message ?? TC.entryInvalid}`;
  const field = (
    <View testID={testID} style={[s.field, onForest && s.forest, outline, disabled && s.fieldDisabled]}>
      <Reanimated.View pointerEvents="none" testID={`${testID}-ring`} style={[s.ring, { borderColor: ringColor }, ringStyle]} />
      <View style={s.labelRow}>
        <Txt role="meta" tone="secondary" numberOfLines={1} style={[s.label, onForest ? s.forestSecondary : undefined]}>{label}</Txt>
        {message !== null && !disabled ? (
          <PressFeedback kind="button" testID={`${testID}-reset`} accessibilityLabel={TC.entryResetA11y(noun, display)}
            hitSlop={RESET_SLOP} onPress={reset} style={onForest ? [s.reset, s.forestStep] : s.reset}>
            <Icon name="rotate-ccw" size={L.icon.inline} color={controlInk} />
            <Txt role="meta" style={[tabular, onForest ? s.forestInk : undefined]}>{display}</Txt>
          </PressFeedback>
        ) : null}
      </View>
      <View style={s.row}>
        <PressFeedback kind="button" testID={`${testID}-decrease`} accessibilityLabel={`Decrease next set ${noun}`}
          disabled={disabled || atMin} onPress={() => step(-1)} style={onForest ? [s.step, s.forestStep] : s.step}>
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
            accessibilityHint={message ?? undefined}
            selectionColor={t.color.action}
            style={[typeStyles.value, tabular, s.input, onForest && s.forestNumeral, message !== null && { color: errorInk }]}
          />
        ) : (
          <Pressable ref={valueRef} testID={`${testID}-value`} accessibilityRole="button" accessibilityLabel={valueLabel}
            accessibilityHint={held === null ? TC.valueTileHint : TC.valueTileFixHint} disabled={disabled} onPress={startEditing}
            style={({ pressed }) => [s.valueButton, pressed && (onForest ? s.forestStep : s.valuePressed)]}>
            <Reanimated.View style={[s.valueInner, tickStyle]}>
              <Txt role="value" numberOfLines={1} adjustsFontSizeToFit testID={held === null ? undefined : `${testID}-held`}
                style={[s.valueText, tabular, onForest && s.forestNumeral, held !== null && { color: errorInk }]}>{shown}</Txt>
            </Reanimated.View>
          </Pressable>
        )}
        <PressFeedback kind="button" testID={`${testID}-increase`} accessibilityLabel={`Increase next set ${noun}`}
          disabled={disabled || atMax} onPress={() => step(1)} style={onForest ? [s.step, s.forestStep] : s.step}>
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
  field: {
    minHeight: L.field.minHeight, borderWidth: t.stroke.control, borderColor: t.color.controlBorder,
    borderRadius: t.radius.field, borderCurve: 'continuous', padding: L.field.padding, backgroundColor: t.color.surface,
    gap: L.field.labelGap,
  },
  // Drawn over the field's own border (offset by it), so focus and error never shift the content.
  ring: {
    position: 'absolute', top: -t.stroke.control, right: -t.stroke.control, bottom: -t.stroke.control, left: -t.stroke.control,
    borderWidth: t.stroke.focus, borderRadius: t.radius.field, borderCurve: 'continuous',
  },
  forest: { backgroundColor: workout?.fill, borderColor: workout?.controlBorder },
  forestStep: { backgroundColor: workout?.topBar },
  forestSecondary: { color: workout?.secondary },
  forestInk: { color: workout?.ink },
  forestNumeral: { color: workout?.numeral },
  fieldDisabled: { backgroundColor: t.color.disabledSurface },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: L.field.innerGap },
  label: { flexShrink: 1 },
  reset: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s4, paddingHorizontal: t.space.s8,
    borderRadius: t.radius.capsule, backgroundColor: t.color.selection,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: L.field.innerGap },
  step: {
    width: L.field.controlTarget, height: L.field.controlTarget, borderRadius: t.radius.capsule,
    backgroundColor: t.color.selection, alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  valueButton: {
    flex: 1, minWidth: L.field.valueMinWidth, minHeight: L.frame.minimumTarget, alignItems: 'center', justifyContent: 'center',
    borderRadius: t.radius.small,
  },
  valueInner: { alignSelf: 'stretch', alignItems: 'center' },
  valuePressed: { backgroundColor: t.color.selection },
  valueText: { textAlign: 'center' },
  input: {
    flex: 1, minWidth: L.field.valueMinWidth, minHeight: L.frame.minimumTarget, textAlign: 'center', color: t.color.ink,
    paddingTop: 0, paddingBottom: 0, paddingLeft: 0, paddingRight: 0,
  },
});
