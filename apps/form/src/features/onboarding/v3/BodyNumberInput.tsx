// Typed number entry with minus and plus steppers, for the Body sheet. Plain React Native `TextInput`, styled to
// match `TextAnswer`, with Class A steppers (the press changes colour only; a `selection` haptic fires per step
// that really changed the value). The steppers are one `adjustable` element so VoiceOver can swipe up and down.
import { tokens as v3 } from '../../shared/editions.tokens';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { Txt } from '../../../variants/a/primitives';
import { typeStyles, useEssentialOutline, useTextScale } from '../../../variants/a/theme';
import { Icon } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { actionText, L, t } from '../../shared/tokens';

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
  const step = (direction: -1 | 1) => { if (onStep(direction)) haptic('selection'); };
  return (
    <View style={[s.row, flex && s.flex, large && s.rowLarge]}>
      <View style={[s.field, outline, focused && s.fieldFocused, flex && s.flex]}>
        <TextInput
          testID={`${testID}-input`} value={value} placeholder={placeholder} placeholderTextColor={t.color.secondary}
          accessibilityLabel={label} keyboardType={keyboardType} selectionColor={actionText} maxLength={7}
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
        <StepButton testID={`${testID}-down`} icon="minus" disabled={!canStep.down} onPress={() => step(-1)} large={large} />
        <StepButton testID={`${testID}-up`} icon="plus" disabled={!canStep.up} onPress={() => step(1)} large={large} />
      </View>
    </View>
  );
}

function StepButton({ icon, onPress, disabled, testID, large }: { icon: 'minus' | 'plus'; onPress: () => void; disabled: boolean; testID: string; large: boolean }) {
  return (
    <Pressable testID={testID} accessible={false} importantForAccessibility="no" disabled={disabled} onPress={onPress}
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
    flexDirection: 'row', alignItems: 'center', gap: t.space.s8, minHeight: L.textAnswer.minHeight, minWidth: v3.size.pt96,
    paddingHorizontal: t.space.s16, borderRadius: t.radius.field, borderWidth: t.stroke.control, borderColor: t.color.controlBorder, backgroundColor: t.color.surface,
  },
  fieldFocused: { borderColor: actionText, borderWidth: t.stroke.selection },
  input: { flex: 1, color: t.color.ink, paddingVertical: t.space.s12, minHeight: L.textAnswer.minHeight },
  steppers: { flexDirection: 'row', gap: t.space.s8 },
  button: {
    width: t.layout.frame.minimumTarget, height: t.layout.frame.minimumTarget, alignItems: 'center', justifyContent: 'center',
    borderRadius: t.radius.capsule, backgroundColor: t.color.surface, borderWidth: t.stroke.control, borderColor: t.color.controlBorder,
  },
  buttonLarge: { width: v3.size.pt56, height: v3.size.pt56 },
  buttonPressed: { backgroundColor: t.color.selection },
  buttonDisabled: { backgroundColor: t.color.disabledSurface },
});
