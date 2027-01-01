// Typed number entry with minus and plus steppers, for the Body sheet. Plain React Native `TextInput`, styled to
// match `TextAnswer`, with Class A steppers (the press changes colour only; a `selection` haptic fires per step
// that really changed the value). The steppers are one `adjustable` element so VoiceOver can swipe up and down.
//
// Ergonomics: focusing the field selects its number, so typing replaces it; a stepper at the edge of the range
// dims; holding a stepper repeats it (after `motionDuration.page`, every `STEP_REPEAT_MS`), with the selection
// haptic on the first three steps only, and stops at the edge or on release.
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { Txt } from '../../../variants/a/primitives';
import { typeStyles, useEssentialOutline, useTextScale } from '../../../variants/a/theme';
import { Icon } from '../../shared/icons';
import { haptic, motionDuration } from '../../shared/motion';
import { actionText, L, t } from '../../shared/tokens';
import { STEP_REPEAT_HAPTICS, STEP_REPEAT_MS } from './motionLocal';

export function BodyNumberInput({
  label, value, placeholder, keyboardType = 'number-pad', unit, spoken, onChangeText, onStep, canStep = { down: true, up: true }, testID, flex,
}: {
  /** "Age", "Weight": the field's name, also the adjustable group's label. */
  label: string;
  value: string;
  /** The seed, shown only while the field is empty. It is never an answer. */
  placeholder: string;
  keyboardType?: KeyboardTypeOptions;
  unit?: string;
  /** The adjustable group's spoken value, e.g. "40 years". */
  spoken?: string;
  onChangeText: (text: string) => void;
  /** −1 or +1, one step. Returns nothing: the owner decides whether the value changed. */
  onStep: (direction: -1 | 1) => boolean;
  canStep?: { down: boolean; up: boolean };
  testID: string;
  flex?: boolean;
}) {
  const { large } = useTextScale();
  const outline = useEssentialOutline();
  const [focused, setFocused] = useState(false);
  /** One step; `repeat` counts the earlier steps of this press (0 for a tap), and the haptic rests after the third. */
  const step = (direction: -1 | 1, repeat = 0) => { if (onStep(direction) && repeat < STEP_REPEAT_HAPTICS) haptic('selection'); };
  return (
    <View style={[s.row, flex && s.flex, large && s.rowLarge]}>
      <View style={[s.field, outline, focused && s.fieldFocused, flex && s.flex]}>
        <TextInput
          testID={`${testID}-input`} value={value} placeholder={placeholder} placeholderTextColor={t.color.secondary}
          accessibilityLabel={label} keyboardType={keyboardType} selectionColor={actionText} maxLength={7} selectTextOnFocus
          onChangeText={onChangeText} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          style={[typeStyles.value, s.input]}
        />
        {unit ? <Txt role="meta" tone="secondary">{unit}</Txt> : null}
      </View>
      <View testID={`${testID}-stepper`} accessible accessibilityRole="adjustable" accessibilityLabel={label}
        accessibilityValue={{ text: spoken ?? (value || placeholder) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={event => {
          if (event.nativeEvent.actionName === 'increment') step(1);
          else if (event.nativeEvent.actionName === 'decrement') step(-1);
        }}
        style={s.steppers}>
        <StepButton testID={`${testID}-down`} icon="minus" disabled={!canStep.down} onStep={repeat => step(-1, repeat)} large={large} />
        <StepButton testID={`${testID}-up`} icon="plus" disabled={!canStep.up} onStep={repeat => step(1, repeat)} large={large} />
      </View>
    </View>
  );
}

/** A stepper. A tap steps once; a hold steps again and again until release, the range's edge, or unmount. */
function StepButton({ icon, onStep, disabled, testID, large }: {
  icon: 'minus' | 'plus'; onStep: (repeat: number) => void; disabled: boolean; testID: string; large: boolean;
}) {
  // The latest step, so a hold always steps from the value now on screen rather than from when it began.
  const latest = useRef(onStep);
  latest.current = onStep;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } };
  useEffect(() => stop, []);
  useEffect(() => { if (disabled) stop(); }, [disabled]);
  const hold = () => {
    stop();
    let repeat = 0;
    const tick = () => {
      latest.current(repeat);
      repeat += 1;
      timer.current = setTimeout(tick, STEP_REPEAT_MS);
    };
    tick();
  };
  return (
    <Pressable testID={testID} accessible={false} importantForAccessibility="no" disabled={disabled} onPress={() => latest.current(0)}
      onLongPress={hold} delayLongPress={motionDuration.page} onPressOut={stop}
      style={({ pressed }) => [s.button, large && s.buttonLarge, pressed && s.buttonPressed, disabled && s.buttonDisabled]}>
      <Icon name={icon} size={L.icon.standard} color={disabled ? t.color.secondary : t.color.ink} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12 },
  rowLarge: { flexWrap: 'wrap' },
  flex: { flex: 1 },
  field: {
    flexDirection: 'row', alignItems: 'center', gap: t.space.s8, minHeight: L.textAnswer.minHeight, minWidth: L.onboardingV3.numberMinWidth,
    paddingHorizontal: t.space.s16, borderRadius: t.radius.field, borderWidth: t.stroke.control, borderColor: t.color.controlBorder, backgroundColor: t.color.surface,
  },
  fieldFocused: { borderColor: actionText, borderWidth: t.stroke.selection },
  input: { flex: 1, color: t.color.ink, paddingVertical: t.space.s12, minHeight: L.textAnswer.minHeight },
  steppers: { flexDirection: 'row', gap: t.space.s8 },
  button: {
    width: t.layout.frame.minimumTarget, height: t.layout.frame.minimumTarget, alignItems: 'center', justifyContent: 'center',
    borderRadius: t.radius.capsule, backgroundColor: t.color.surface, borderWidth: t.stroke.control, borderColor: t.color.controlBorder,
  },
  buttonLarge: { width: L.onboardingV3.stepperLarge, height: L.onboardingV3.stepperLarge },
  buttonPressed: { backgroundColor: t.color.selection },
  buttonDisabled: { backgroundColor: t.color.disabledSurface },
});
