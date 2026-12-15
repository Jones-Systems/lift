// The verification code as six cells over one real text input. The input is the only control: it holds the value, the
// keyboard, one-time-code autofill and paste, and it is deliberately given no `maxLength` (a native limit would cut a
// pasted "Your Form code is 123456" before the caller's digit filter ran). The cells only draw what the input holds.
// At large text the cells cannot honour the text scale, so a plain labelled field takes their place.
// Typing never fires a haptic; the caller owns what happens on a rejected code (shake, error text).
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { springConfig, staggerDelay } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import { L, t, variantTheme } from '../shared/tokens';
import { FieldError, Shake, TextAnswer, Txt } from '../shared/ui';
import { useTextScale } from '../../variants/a/theme';
import { codeCellModel, type CodeCell } from './authForm';

const LABEL = '6-digit code';
/** A newly filled cell pops in from this scale. */
const POP_FROM = 0.9;

export type CodeCellsProps = {
  value: string;
  onChangeText: (next: string) => void;
  /** Message for a rejected code. Draws the error border and the message under the cells. */
  error: string | null;
  /** Changes when a verify was rejected; the row shakes once per change (not under Reduce Motion). */
  shakeKey: number;
  editable?: boolean;
  onSubmitEditing?: () => void;
  testID: 'a-otp-field';
};

export function CodeCells({ value, onChangeText, error, shakeKey, editable = true, onSubmitEditing, testID }: CodeCellsProps) {
  const { large } = useTextScale();
  if (large) {
    return (
      <Shake trigger={shakeKey || null}>
        <TextAnswer label={LABEL} value={value} onChangeText={onChangeText} testID={testID} keyboardType="number-pad"
          autoComplete="one-time-code" textContentType="oneTimeCode" errorMessage={error} onSubmitEditing={onSubmitEditing} />
      </Shake>
    );
  }
  return <CellRow value={value} onChangeText={onChangeText} error={error} shakeKey={shakeKey} editable={editable}
    onSubmitEditing={onSubmitEditing} testID={testID} />;
}

function CellRow({ value, onChangeText, error, shakeKey, editable, onSubmitEditing, testID }: Omit<CodeCellsProps, 'editable'> & { editable: boolean }) {
  const reduce = useReduceMotion();
  const [focused, setFocused] = useState(false);
  const { cells, a11yValue } = codeCellModel(value, focused);
  // A paste or autofill adds several digits at once; their cells pop one after another instead of together.
  const filledBefore = useRef(value.length);
  const burstFrom = value.length - filledBefore.current > 1 ? filledBefore.current : null;
  useEffect(() => { filledBefore.current = value.length; });
  return (
    <View>
      <Shake trigger={shakeKey || null}>
        <View testID={testID} style={s.row}>
          <View style={s.cells} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
            {cells.map((cell, index) => (
              <Cell key={index} cell={cell} invalid={!!error} reduce={reduce}
                delay={burstFrom !== null && index >= burstFrom ? staggerDelay(index - burstFrom, reduce) : 0} />
            ))}
          </View>
          <TextInput
            testID={`${testID}-input`}
            value={value}
            onChangeText={onChangeText}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            caretHidden
            selectionColor={t.color.transparent}
            editable={editable}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onSubmitEditing={onSubmitEditing}
            accessibilityLabel={LABEL}
            accessibilityValue={{ text: a11yValue }}
            accessibilityHint={error || undefined}
            style={s.input}
          />
        </View>
      </Shake>
      <FieldError message={error} testID={`${testID}-error`} />
    </View>
  );
}

function Cell({ cell, invalid, reduce, delay }: { cell: CodeCell; invalid: boolean; reduce: boolean; delay: number }) {
  const scale = useSharedValue(1);
  const shown = useRef(cell.char);
  useEffect(() => {
    if (shown.current === cell.char) return;
    shown.current = cell.char;
    if (cell.char === null || reduce) { scale.value = 1; return; }
    scale.value = POP_FROM;
    scale.value = withDelay(delay, withSpring(1, springConfig('snappy', reduce)));
  }, [cell.char]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Reanimated.View style={[s.cell, cell.state === 'next' && s.cellNext, invalid && s.cellInvalid, pop]}>
      {cell.char !== null ? <Txt role="value" style={s.digit}>{cell.char}</Txt> : null}
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  row: { height: L.textAnswer.minHeight },
  cells: { flexDirection: 'row', gap: t.space.s8, justifyContent: 'center' },
  cell: {
    width: t.space.s48, height: L.textAnswer.minHeight, borderRadius: t.radius.small, borderCurve: 'continuous',
    borderWidth: t.stroke.control, borderColor: t.color.controlBorder, backgroundColor: t.color.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  cellNext: { borderWidth: t.stroke.focus, borderColor: variantTheme?.color.actionBorder ?? t.color.action },
  cellInvalid: { borderWidth: t.stroke.focus, borderColor: t.color.error },
  digit: { fontVariant: ['tabular-nums'] },
  input: {
    position: 'absolute', top: t.space.s0, right: t.space.s0, bottom: t.space.s0, left: t.space.s0,
    color: t.color.transparent,
  },
});
