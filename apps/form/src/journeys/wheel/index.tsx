import React, { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { displayNumber, parseEntry, quickStep, rangeFor, stepValue, wheelRows, type QuantityProps, type Range, type WheelHandle } from './model';
import { palettes, s, wheel } from './tokens';
import { Wheel } from './Wheel';

export type { QuantityProps } from './model';

const web = Platform.OS === 'web';
function availability(reason: string | undefined, descriptionId: string) {
  return {
    disabled: !!reason,
    accessibilityState: { disabled: !!reason },
    accessibilityHint: reason,
    ...(web && reason ? { 'aria-describedby': descriptionId } : {}),
  };
}

export function Quantity({ kind, value, unit, onChange, variant, disabled, disabledReason, compact,
  label = kind === 'load' ? 'Load' : 'Reps', accent = palettes[variant].accent,
  ink = palettes[variant].ink, surface = palettes[variant].surface }: QuantityProps) {
  const [editing, setEditing] = useState<Pick<QuantityProps, 'kind' | 'unit' | 'value'> | null>(null);
  const reasonId = useId();
  const { fontScale } = useWindowDimensions();
  const range = rangeFor(kind, unit);
  const { suffix, min, max } = range;
  const bounded = Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
  const current = kind === 'reps' ? Math.round(bounded) : bounded;
  const lower = stepValue(current, -1, range);
  const higher = stepValue(current, 1, range);
  const reason = disabled ? disabledReason || `${label} is unavailable.` : undefined;
  const limit = lower === current ? `Minimum ${current} ${suffix}` : higher === current ? `Maximum ${displayNumber(current)} ${suffix}` : undefined;
  const stacked = fontScale > 1.2 || displayNumber(current).length * fontScale > 4;

  const open = !disabled && editing?.kind === kind && editing.unit === unit && editing.value === value;
  useLayoutEffect(() => { if (!open) setEditing(null); }, [open]);

  function change(next: number) {
    if (disabled || next === value || !Number.isFinite(next) || next < min || next > max) return;
    haptic('selection');
    onChange(next);
  }
  function step(direction: -1 | 1) {
    const next = direction < 0 ? lower : higher;
    if (next !== current) change(next);
  }
  const show = () => { if (!disabled) setEditing({ kind, unit, value }); };
  const stepButton = (direction: -1 | 1) => {
    const down = direction < 0;
    const blocked = reason || ((down ? lower : higher) === current ? limit : undefined);
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`${down ? 'Decrease' : 'Increase'} ${label}`}
        {...availability(blocked, reasonId)} onPress={() => step(direction)}
        style={({ pressed }) => [s.step, blocked && s.unavailable, pressed && s.feedback]}>
        <Text style={[s.sign, { color: accent }]}>{down ? '−' : '+'}</Text>
      </Pressable>
    );
  };
  const opener = (
    <Pressable accessibilityRole={web ? 'button' : 'adjustable'} accessibilityLabel={web ? `${label}, ${current} ${suffix}` : label}
      accessibilityValue={{ min, max, now: current, text: `${current} ${suffix}` }}
      accessibilityActions={disabled ? [] : [{ name: 'increment' }, { name: 'decrement' }, { name: 'activate', label: 'Open wheel' }]}
      onAccessibilityAction={({ nativeEvent: { actionName } }) => {
        if (actionName === 'increment') step(1);
        if (actionName === 'decrement') step(-1);
        if (actionName === 'activate') show();
      }}
      {...availability(reason, reasonId)}
      accessibilityHint={reason || 'Open the wheel or enter an exact value.'}
      onPress={show} style={({ pressed }) => [s.opener, stacked && s.stackedOpener, disabled && s.unavailable, pressed && s.feedback]}>
      <Text style={[s.number, compact && s.compactNumber, { color: ink }]}>{displayNumber(current)}</Text>
      <Text style={[s.suffix, { color: ink }]}>{suffix}</Text>
    </Pressable>
  );

  return (
    <View style={s.field}>
      <View style={[s.stepper, compact && s.compact, stacked && s.stacked, { backgroundColor: surface }]}>
        {stacked ? <>{opener}<View style={s.stackedSteps}>{stepButton(-1)}{stepButton(1)}</View></>
          : <>{stepButton(-1)}{opener}{stepButton(1)}</>}
      </View>
      {reason || limit ? (
        <View tabIndex={web ? 0 : undefined} accessibilityLabel={web ? `${label}. ${reason || limit}` : undefined}>
          <Text nativeID={reasonId} style={[s.reason, { color: ink }]}>{reason || limit}</Text>
        </View>
      ) : null}
      {open && (
        <QuantitySheet initial={current} range={range} label={label} variant={variant}
          onClose={() => setEditing(null)} onCommit={change} />
      )}
    </View>
  );
}

type SheetProps = {
  initial: number;
  range: Range;
  label: string;
  variant: QuantityProps['variant'];
  onClose: () => void;
  onCommit: (value: number) => void;
};

function QuantitySheet({ initial, range, label, variant, onClose, onCommit }: SheetProps) {
  const { height, width, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const { ink, accent, band, paper } = palettes[variant];
  const [draft, setDraft] = useState(initial);
  const [entry, setEntry] = useState<string | null>(null);
  const closed = useRef(false);
  const wheelRef = useRef<WheelHandle>(null);
  const titleRef = useRef<Text>(null);
  const messageId = useId();
  const { min, max, step, suffix } = range;
  const rows = useMemo(() => wheelRows({ min, max, step, suffix }, draft), [min, max, step, suffix, draft]);
  const rowHeight = Math.ceil(wheel.row * Math.min(wheel.maxScale, Math.max(1, fontScale)));
  const room = height - insets.top - insets.bottom - wheel.chrome * Math.max(1, fontScale);
  const flank = room >= rowHeight * 5 ? 2 : room >= rowHeight * 3 ? 1 : 0;
  const title = suffix === 'reps' ? label : `${label} · ${suffix}`;
  const separateTitle = fontScale > 1.25 || title.length * fontScale * 11 > width - 220;
  const instructions = suffix === 'reps' ? 'Enter a whole number from 1 to 100.' : `Enter a load from 0 to ${Math.floor(max * 100) / 100} ${suffix}.`;
  const error = entry !== null && parseEntry(entry, range) === null ? `Invalid value. ${instructions}` : undefined;

  useLayoutEffect(() => {
    closed.current = false;
    return () => { closed.current = true; };
  }, []);

  function close(confirm: boolean) {
    if (closed.current) return;
    const result = entry === null ? wheelRef.current?.read() : parseEntry(entry, range);
    if (confirm && result == null) return;
    closed.current = true;
    Keyboard.dismiss();
    onClose();
    if (confirm && result != null && result !== initial) onCommit(result);
  }
  const cancel = () => close(false);
  const done = () => close(true);
  const toggleEntry = () => {
    if (entry === null) {
      const observed = wheelRef.current?.read() ?? draft;
      setDraft(observed);
      setEntry(String(observed));
    } else {
      Keyboard.dismiss();
      setDraft(parseEntry(entry, range) ?? draft);
      setEntry(null);
    }
  };
  const heading = <Text ref={titleRef} accessibilityRole="header" style={[s.title, { color: ink }]}>{title}</Text>;
  const controls = (
    <>
      {separateTitle && heading}
      <View style={s.toolbar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel" onPress={cancel}
          style={({ pressed }) => [s.action, pressed && s.feedback]}>
          <Text style={[s.actionText, { color: ink }]}>Cancel</Text>
        </Pressable>
        {!separateTitle && heading}
        <Pressable accessibilityRole="button" accessibilityLabel="Done" onPress={done} {...availability(error, messageId)}
          style={({ pressed }) => [s.action, { backgroundColor: accent }, error && s.unavailable, pressed && s.feedback]}>
          <Text style={[s.actionText, s.confirm]}>Done</Text>
        </Pressable>
      </View>
      {entry === null ? (
        <View style={[s.viewport, { height: rowHeight * (flank * 2 + 1) }]}>
          <View pointerEvents="none" style={[s.band, { height: rowHeight, backgroundColor: band }]}>
            <Text accessible={false} maxFontSizeMultiplier={wheel.maxScale} style={[s.bandUnit, { color: accent }]}>{suffix}</Text>
          </View>
          <Wheel ref={wheelRef} rows={rows} initial={draft} label={`${label} wheel`} suffix={suffix}
            flank={flank} rowHeight={rowHeight} ink={ink} reduceMotion={reduceMotion} onDone={done} />
        </View>
      ) : (
        <View>
          <TextInput autoFocus selectTextOnFocus value={entry} onChangeText={setEntry} onSubmitEditing={done}
            inputMode={suffix === 'reps' ? 'numeric' : 'decimal'} returnKeyType="done" submitBehavior="submit"
            accessibilityLabel={`Exact ${label}, ${suffix}`} accessibilityHint={instructions}
            {...(web ? { 'aria-describedby': messageId, 'aria-invalid': !!error } : {})}
            style={[s.digit, s.entry, { backgroundColor: band, color: ink, borderColor: error ? wheel.warning : accent }]} />
          <View tabIndex={web && error ? 0 : undefined}>
            <Text nativeID={messageId} aria-live="polite" style={[s.message, error && s.warning]}>{error || instructions}</Text>
          </View>
        </View>
      )}
      {entry === null && <View style={s.quick}>
        {([-1, 1] as const).map(direction => {
          const amount = quickStep(range);
          const unitText = suffix === 'reps' ? (amount === 1 ? 'rep' : 'reps') : suffix;
          const sign = direction < 0 ? '−' : '+';
          const button = <Pressable key={direction} accessibilityRole="button"
            accessibilityLabel={`${direction < 0 ? 'Decrease' : 'Increase'} by ${displayNumber(amount)} ${unitText}`}
            onPress={() => wheelRef.current?.nudge(direction * amount)}
            style={({ pressed }) => [s.quickAction, { backgroundColor: band }, pressed && s.feedback]}>
            <Text style={[s.quickText, { color: ink }]}>{`${sign}${displayNumber(amount)} ${unitText}`}</Text>
          </Pressable>;
          return direction < 0 ? button : <React.Fragment key={direction}>
            <Text style={[s.was, { color: ink }]}>{`Was ${displayNumber(initial)} ${suffix}`}</Text>{button}
          </React.Fragment>;
        })}
      </View>}
      <Pressable accessibilityRole="button" onPress={toggleEntry} style={({ pressed }) => [s.action, pressed && s.feedback]}>
        <Text style={[s.actionText, { color: accent }]}>{entry === null ? 'Enter exact value' : 'Use wheel'}</Text>
      </Pressable>
    </>
  );

  return (
    <Modal transparent visible animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={cancel}
      {...(web ? { 'aria-label': title } : {})}
      onShow={() => {
        if (web) wheelRef.current?.focus?.();
        else if (titleRef.current) AccessibilityInfo.sendAccessibilityEvent(titleRef.current, 'focus');
      }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} enabled={!web}
        style={[s.overlay, { paddingTop: insets.top }]}>
        {/* On touch screens, closing at responder release can send the following
            browser click to a control underneath. Consume that click on the
            backdrop itself, without adding a stop to the modal's focus loop. */}
        {web
          ? <div aria-hidden="true" style={{ position: 'absolute', inset: 0, touchAction: 'manipulation', cursor: 'pointer' }}
              onClick={event => { event.stopPropagation(); cancel(); }} />
          : <Pressable testID="quantity-backdrop" accessible={false} onPress={cancel} style={StyleSheet.absoluteFill} />}
        <View accessibilityViewIsModal onAccessibilityEscape={cancel} style={[s.panel, { backgroundColor: paper,
          paddingLeft: wheel.gutter + insets.left, paddingRight: wheel.gutter + insets.right,
          paddingBottom: Math.max(wheel.inset, insets.bottom),
        }]}>
          {entry === null ? controls : (
            <ScrollView style={s.entryArea} contentContainerStyle={s.entryContent}
              keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
              {controls}
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
