// A number field that replaces ±1 steppers: tap the number to type it on a number pad, minus and plus buttons
// that repeat while held (after 400 ms, then every 80 ms), optional quick-step chips for larger moves, and an
// inline error for an entry outside the range. The typed text is never rewritten behind the person's back.
//
// Test IDs follow the old stepper: the field carries `testID` and the label "<label>, <value>", the buttons are
// labelled "Decrease <label>" / "Increase <label>" (journeys tap those), and the error is `<testID>-error`.
// New IDs: `<testID>-decrease`, `-increase`, `-value`, `-input` and `-chip-<p|n><amount>`.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo, Platform, Pressable, StyleSheet, TextInput, View, type AccessibilityActionEvent, type StyleProp, type ViewStyle,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { Txt } from '../../../variants/a/primitives';
import { maxMultiplier, typeStyles, useEssentialOutline, useTextScale, type TypeRole } from '../../../variants/a/theme';
import { Icon } from '../icons';
import { FieldError } from '../inline';
import { haptic } from '../motion';
import { L, t } from '../tokens';
import { InputDoneBar, useDoneBarId } from './InputDoneBar';
import { checkTyped, holdRepeat, rangeMessage } from './model';
import { useColorPress } from './press';
import { decimalsOf, formatNumber, roundTo } from './units';
import type { EntrySize } from './WheelPicker';

export type NumberFieldProps = {
  /** What the number is: "Reps", "Weight, kg". Also the base of the button and screen-reader labels. */
  label: string;
  /** The current value, or null while nothing has been entered (shown as a dash). */
  value: number | null;
  onChange: (value: number) => void;
  min: number;
  max: number;
  /** Size of one minus or plus press. Defaults to 1. */
  step?: number;
  /** Unit spoken with the value ("kg"). Add it to `label` too if it should be visible. */
  unit?: string;
  /** Where the first press starts from when `value` is null. Defaults to `min`. */
  startAt?: number;
  /**
   * Quick-step chips, signed amounts: `[5, 10]` shows "+5" and "+10"; `[-10, -5, 5, 10]` shows both directions.
   * Leave empty for a Basic field.
   */
  quickSteps?: readonly number[];
  /** Standard rows are 44 pt; Large buttons are at least 56 pt with the chips wrapping beneath. Defaults to the system text scale. */
  size?: EntrySize;
  /** A message from the screen (a server rejection, say). It wins over the field's own range message. */
  errorMessage?: string | null;
  /** Row text. Defaults to the number with the decimals its step needs. */
  format?: (value: number) => string;
  /** Stretch to the full width instead of sharing a row. */
  full?: boolean;
  focused?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

const VALUE_ROLE: Record<EntrySize, TypeRole> = { standard: 'value', large: 'stat' };

/** Minus and plus buttons: 44 pt standard, 56 pt large. */
export function numberFieldTarget(size: EntrySize): number {
  return size === 'large' ? L.button.minHeight : L.field.controlTarget;
}

function chipId(amount: number): string {
  return `${amount < 0 ? 'n' : 'p'}${Math.abs(amount)}`.replace('.', '_');
}

export function NumberField(props: NumberFieldProps) {
  const { label, value, onChange, min, max, step = 1, unit, startAt, quickSteps = [], errorMessage, testID, focused: focusedProp } = props;
  const { large } = useTextScale();
  const size: EntrySize = props.size ?? (large ? 'large' : 'standard');
  const outline = useEssentialOutline();
  const decimals = decimalsOf(step);
  const format = props.format ?? ((n: number) => formatNumber(n, step));
  // A chip shows its own amount ("+5", "+2.5"), not the field's decimals: step 2.5 must not turn "+5" into "+5.0".
  const amountText = props.format ?? ((n: number) => formatNumber(n, n));
  const range = useMemo(() => ({ min, max, step }), [min, max, step]);
  const stacked = size === 'large';

  const [editing, setEditing] = useState(false);
  const [focused, setFocused] = useState(false);
  const doneBarId = useDoneBarId();
  /**
   * What a rejected entry was rejected against: the same range, unit and value. A draft belongs to that context
   * only, so a new unit, bounds or a value set by the screen drops it at render time rather than leaving a stale
   * message and a number that no longer means anything.
   */
  const context = `${min}|${max}|${unit ?? ''}|${value ?? ''}`;
  const contextRef = useRef(context);
  contextRef.current = context;
  /** The text the person typed and its problem, kept on screen until they edit again or press a button. */
  const [stored, setDraft] = useState<{ text: string; error: string | null; context: string } | null>(null);
  const draft = stored && stored.context === context ? stored : null;
  const draftRef = useRef('');
  const invalidText = useRef<{ text: string; context: string } | null>(null);
  const editingRef = useRef(false);
  /** The value when typing began, which a rejected entry puts back (typing commits in-range readings as it goes). */
  const editStart = useRef<number | null>(null);

  const latest = useRef({ value, onChange, min, max, step, startAt, decimals });
  latest.current = { value, onChange, min, max, step, startAt, decimals };
  /** Value after the most recent step: a held button reads this so a repeat never works from a stale prop. */
  const current = useRef<number | null>(value);
  useEffect(() => { current.current = value; }, [value]);

  const spoken = (n: number) => (unit ? `${format(n)} ${unit}` : format(n));
  const shown = value === null ? '—' : format(value);

  /** Applies a signed change (or sets an absolute value) with clamping; returns false when nothing changed. */
  const apply = useCallback((to: number): boolean => {
    const l = latest.current;
    const next = roundTo(Math.min(l.max, Math.max(l.min, to)), l.decimals);
    if (next === current.current) return false;
    current.current = next;
    invalidText.current = null;
    l.onChange(next);
    setDraft(null);
    return true;
  }, []);

  const base = useCallback(() => {
    const l = latest.current;
    const from = current.current;
    return from === null ? Math.min(l.max, Math.max(l.min, l.startAt ?? l.min)) : from;
  }, []);

  const nudge = useCallback((direction: -1 | 1) => {
    const l = latest.current;
    // From nothing the first press lands on the start value rather than stepping off it.
    if (current.current === null) return apply(base());
    return apply(base() + direction * l.step);
  }, [apply, base]);

  /* ---- typing ---- */

  const startEditing = useCallback(() => {
    if (editingRef.current) return;
    editingRef.current = true;
    // Typing again after a rejected entry resumes that entry so it can be corrected, not retyped. A rejection made
    // against another range or unit is not resumed.
    const resume = invalidText.current && invalidText.current.context === contextRef.current ? invalidText.current.text : null;
    draftRef.current = resume ?? (latest.current.value === null ? '' : formatNumber(latest.current.value, latest.current.step));
    editStart.current = latest.current.value;
    setDraft(null);
    setEditing(true);
  }, []);

  /**
   * Each keystroke that reads as a number inside the range reaches the parent at once, so no screen reads a stale
   * value. Only when the field held a value before typing began: a rejected entry puts that value back, and from an
   * empty field there is none to put back, so nothing is reported until the entry closes.
   */
  const typed = useCallback((text: string) => {
    draftRef.current = text;
    if (editStart.current === null) return;
    const result = checkTyped(text, range);
    if (result.ok) apply(result.value);
  }, [apply, range]);

  /**
   * Closes the entry. A reading inside the range stands; empty text or a rejected entry puts the value back to what it
   * was before typing began (readings reported on the way, the "5" and "50" of "500" or the "4" left by clearing the
   * field, are not what the person meant to keep). `quiet` skips the closing haptic when a button press, which gives
   * its own, closed the entry.
   */
  const finishEditing = useCallback((text: string, quiet = false) => {
    if (!editingRef.current) return;
    editingRef.current = false;
    setEditing(false);
    const l = latest.current;
    const start = editStart.current;
    const restore = () => {
      if (start !== null && current.current !== start) {
        current.current = start;
        l.onChange(start);
      }
    };
    const result = checkTyped(text, range);
    if (result.ok) {
      invalidText.current = null;
      apply(result.value);
      // Typing reported the value as it went and stayed quiet; the one haptic is for the entry that closes on a new value.
      if (!quiet && current.current !== editStart.current) haptic('selection');
      setDraft(null);
      return;
    }
    restore();
    if (result.reason === 'empty') { invalidText.current = null; setDraft(null); return; }
    // Keep what was typed on screen with the reason. The context is the one the parent will render with once it has
    // taken the value back.
    const rejectedAgainst = `${l.min}|${l.max}|${unit ?? ''}|${current.current ?? ''}`;
    invalidText.current = { text, context: rejectedAgainst };
    setDraft({ text, error: rangeMessage({ min: l.min, max: l.max }, unit, format), context: rejectedAgainst });
  }, [apply, format, range, unit]);

  /**
   * Closes an open entry, committing what was typed. A press on a step button or chip does this first and then steps
   * from that number: host screens keep taps from blurring the field, so without it the input stays open and commits
   * its stale text over the step when it closes. Harmless when nothing is open (a press from assistive tech may arrive
   * without a press-in, so press and press-in both call it).
   */
  const commitEntry = useCallback(() => {
    if (editingRef.current) finishEditing(draftRef.current, true);
  }, [finishEditing]);

  /* ---- hold to repeat ---- */

  const timers = useRef<{ delay: ReturnType<typeof setTimeout> | null; interval: ReturnType<typeof setInterval> | null }>({ delay: null, interval: null });
  const held = useRef(false);
  const ticks = useRef(0);
  const stop = useCallback(() => {
    if (timers.current.delay) clearTimeout(timers.current.delay);
    if (timers.current.interval) clearInterval(timers.current.interval);
    timers.current = { delay: null, interval: null };
  }, []);
  useEffect(() => stop, [stop]);

  const holdStart = useCallback((direction: -1 | 1) => {
    commitEntry();
    stop();
    held.current = false;
    ticks.current = 0;
    const tick = () => {
      held.current = true;
      if (!nudge(direction)) { stop(); return; }
      ticks.current += 1;
      // The press already gave its haptic; a held repeat ticks for the first few steps and then stays quiet.
      if (ticks.current <= holdRepeat.hapticTicks) haptic('selection');
    };
    timers.current.delay = setTimeout(() => {
      tick();
      timers.current.interval = setInterval(tick, holdRepeat.intervalMs);
    }, holdRepeat.delayMs);
  }, [commitEntry, nudge, stop]);

  const press = useCallback((direction: -1 | 1) => {
    commitEntry();
    // A hold that already repeated has done its work; its release is not another step.
    if (held.current) { held.current = false; return; }
    if (nudge(direction)) haptic('selection');
  }, [commitEntry, nudge]);

  /* ---- assistive tech ---- */

  const onAccessibilityAction = useCallback((event: AccessibilityActionEvent) => {
    switch (event.nativeEvent.actionName) {
      case 'increment': if (nudge(1)) haptic('selection'); break;
      case 'decrement': if (nudge(-1)) haptic('selection'); break;
      case 'activate': startEditing(); break;
      default: break;
    }
  }, [nudge, startEditing]);

  useEffect(() => {
    if (draft?.error) AccessibilityInfo.announceForAccessibility(draft.error);
  }, [draft?.error]);

  /** Web: the number is a slider (`adjustable`), so it takes the slider keys. Enter and Space press it, which opens typing. */
  const onKeyDown = useCallback((event: { key: string; preventDefault?: () => void }) => {
    const l = latest.current;
    switch (event.key) {
      case 'ArrowUp': case 'ArrowRight': nudge(1); break;
      case 'ArrowDown': case 'ArrowLeft': nudge(-1); break;
      case 'Home': apply(l.min); break;
      case 'End': apply(l.max); break;
      default: return;
    }
    event.preventDefault?.();
  }, [apply, nudge]);
  const web = Platform.OS === 'web' ? ({ focusable: true, onKeyDown } as object) : null;

  const message = errorMessage || draft?.error || null;
  const role = VALUE_ROLE[size];
  const target = numberFieldTarget(size);
  const atMin = value !== null && value <= min;
  const atMax = value !== null && value >= max;
  const errorId = testID ? `${testID}-error` : undefined;

  const field = (
    <View testID={testID} accessibilityLabel={`${label}, ${value === null ? 'no value' : spoken(value)}`}
      accessibilityHint={message || undefined}
      style={[s.field, outline, focusedProp || focused || editing ? s.fieldFocused : null, message ? s.fieldError : null]}>
      <Txt role="meta" tone="secondary">{label}</Txt>
      <View style={s.row}>
        <StepButton icon="minus" label={`Decrease ${label}`} target={target} disabled={atMin} testID={testID ? `${testID}-decrease` : undefined}
          onPressIn={() => holdStart(-1)} onPressOut={stop} onPress={() => press(-1)} />
        {editing ? (
          <TextInput testID={testID ? `${testID}-input` : undefined} autoFocus selectTextOnFocus
            keyboardType={decimals > 0 ? 'decimal-pad' : 'number-pad'} returnKeyType="done" maxLength={String(max).length + decimals + 1}
            inputAccessoryViewID={doneBarId}
            defaultValue={draftRef.current} accessibilityLabel={`${label}, type a value`} selectionColor={t.color.action}
            onChangeText={typed}
            onSubmitEditing={(event) => finishEditing(event.nativeEvent.text)}
            onFocus={() => setFocused(true)}
            onBlur={() => { setFocused(false); finishEditing(draftRef.current); }}
            maxFontSizeMultiplier={maxMultiplier(role)} style={[typeStyles[role], s.value, s.input]} />
        ) : (
          <Pressable testID={testID ? `${testID}-value` : undefined} accessibilityRole="adjustable"
            accessibilityLabel={label} accessibilityValue={{ min, max, now: value ?? undefined, text: value === null ? 'no value' : spoken(value) }}
            accessibilityHint="Double tap to type a value." accessibilityActions={[
              { name: 'increment' }, { name: 'decrement' }, { name: 'activate', label: 'Type a value' },
            ]} onAccessibilityAction={onAccessibilityAction} onPress={startEditing} {...web}
            style={[s.value, s.valueTap, { minHeight: target }]}>
            <Txt role={role} tone={draft ? 'error' : 'ink'} numberOfLines={1} adjustsFontSizeToFit style={s.valueText}>{draft ? draft.text : shown}</Txt>
          </Pressable>
        )}
        <StepButton icon="plus" label={`Increase ${label}`} target={target} disabled={atMax} testID={testID ? `${testID}-increase` : undefined}
          onPressIn={() => holdStart(1)} onPressOut={stop} onPress={() => press(1)} />
      </View>
    </View>
  );

  const chips = quickSteps.length > 0 ? (
    <View testID={testID ? `${testID}-chips` : undefined} style={[s.chips, stacked && s.chipsLarge]}>
      {quickSteps.map((amount) => {
        const blocked = value !== null && (amount > 0 ? value >= max : value <= min);
        const sign = amount < 0 ? '−' : '+';
        return (
          <Chip key={amount} testID={testID ? `${testID}-chip-${chipId(amount)}` : undefined} target={target} blocked={blocked}
            accessibilityLabel={`${amount < 0 ? 'Subtract' : 'Add'} ${amountText(Math.abs(amount))}${unit ? ` ${unit}` : ''} ${amount < 0 ? 'from' : 'to'} ${label}`}
            onPressIn={commitEntry} onPress={() => { commitEntry(); if (apply(base() + amount)) haptic('selection'); }}>
            <Txt role="bodyStrong" tone={blocked ? 'secondary' : 'action'}>{`${sign}${amountText(Math.abs(amount))}`}</Txt>
          </Chip>
        );
      })}
    </View>
  ) : null;

  const sizing = [!stacked && !props.full && s.fill, props.full && s.full, props.style];
  return (
    <View style={sizing}>
      {field}
      {chips}
      <FieldError message={message} testID={errorId} />
      {editing ? <InputDoneBar nativeID={doneBarId} size={size} testID={testID ? `${testID}-done` : undefined} onDone={() => finishEditing(draftRef.current)} /> : null}
    </View>
  );
}

function StepButton({ icon, label, target, disabled, testID, onPressIn, onPressOut, onPress }: {
  icon: 'minus' | 'plus'; label: string; target: number; disabled: boolean; testID?: string;
  onPressIn: () => void; onPressOut: () => void; onPress: () => void;
}) {
  const press = useColorPress(t.color.selection, t.color.line);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled}
      onPressIn={() => { press.onPressIn(); onPressIn(); }} onPressOut={() => { press.onPressOut(); onPressOut(); }} onPress={onPress}
      style={{ width: target, height: target }}>
      <Animated.View style={[s.button, disabled ? s.buttonDisabled : press.style]}>
        <Icon name={icon} size={L.icon.standard} color={disabled ? t.color.secondary : t.color.action} />
      </Animated.View>
    </Pressable>
  );
}

function Chip({ testID, target, blocked, accessibilityLabel, onPressIn, onPress, children }: {
  testID?: string; target: number; blocked: boolean; accessibilityLabel: string; onPressIn: () => void; onPress: () => void;
  children: ReactNode;
}) {
  const outline = useEssentialOutline();
  const press = useColorPress(t.color.surface, t.color.selection);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: blocked }} disabled={blocked} onPressIn={() => { press.onPressIn(); onPressIn(); }}
      onPressOut={press.onPressOut} onPress={onPress}
      style={{ minHeight: target, minWidth: L.frame.minimumTarget }}>
      <Animated.View style={[s.chip, outline, blocked ? s.chipBlocked : press.style]}>{children}</Animated.View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  full: { alignSelf: 'stretch' },
  field: {
    minHeight: L.field.minHeight, borderWidth: t.stroke.control, borderColor: t.color.controlBorder,
    borderRadius: t.radius.field, borderCurve: 'continuous', padding: L.field.padding,
    backgroundColor: t.color.surface, gap: L.field.labelGap,
  },
  fieldFocused: { borderWidth: t.stroke.focus, borderColor: t.color.ink, padding: t.space.s12 },
  fieldError: { borderWidth: t.stroke.focus, borderColor: t.color.error, padding: t.space.s12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: L.field.innerGap },
  value: { flex: 1, minWidth: L.field.valueMinWidth },
  valueTap: { alignItems: 'center', justifyContent: 'center' },
  valueText: { textAlign: 'center' },
  input: { color: t.color.action, textAlign: 'center', paddingVertical: t.space.s0 },
  button: {
    flex: 1, borderRadius: t.radius.capsule, backgroundColor: t.color.selection, alignItems: 'center', justifyContent: 'center',
  },
  buttonDisabled: { backgroundColor: t.color.disabledSurface },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s8, marginTop: t.space.s8 },
  chipsLarge: { gap: t.space.s12 },
  chip: {
    flex: 1, borderRadius: t.radius.message, borderCurve: 'continuous', borderWidth: t.stroke.control,
    borderColor: t.color.controlBorder, backgroundColor: t.color.surface, paddingHorizontal: t.space.s16,
    alignItems: 'center', justifyContent: 'center',
  },
  chipBlocked: { backgroundColor: t.color.disabledSurface, borderColor: t.color.line },
});
