// The verification code as cells over one real text input. The input is the only control: it holds the value, the
// keyboard, one-time-code autofill and paste, and it is deliberately given no `maxLength` (a native limit would cut a
// pasted "Your Form code is 123456" before the caller's digit filter ran). The cells only draw what the input holds.
// The cells measure the width they are given and size themselves to it: they shrink, then tighten their gap, then
// wrap into even rows, and they grow taller with the text scale, so a digit never clips and a row never overflows on
// any iPhone width. At large text the cells cannot honour the text scale, so a plain labelled field takes their place.
// Typing never fires a haptic; the caller owns what happens on a rejected code (shake, error text).
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, TextInput, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { springConfig, staggerDelay } from '../shared/motion';
import { useReduceMotion } from '../shared/motionProvider';
import { L, t } from '../shared/tokens';
import { FieldError, Shake, TextAnswer, Txt } from '../shared/ui';
import { useTextScale } from '../../variants/a/theme';
import { codeCellLayout, codeCellMetrics, codeCellModel, type CodeCell, type CodeCellSizing } from './authForm';

const LABEL = '6-digit code';
/** A newly filled cell pops in from this scale. */
const POP_FROM = 0.9;

/** Standard cell sizes, from tokens. A cell's digit uses the `value` type role. */
const SIZING: CodeCellSizing = {
  fontSize: t.type.value.fontSize,
  lineHeight: t.type.value.lineHeight,
  cell: t.space.s48,
  height: L.textAnswer.minHeight,
  floor: t.space.s32,
  insetX: t.space.s4 + t.stroke.focus,
  insetY: t.space.s8,
  gap: t.space.s8,
  tightGap: t.space.s4,
};

/** Said once when a paste or one-time-code autofill fills several cells at once. */
export function codeFilledAnnouncement(digits: number): string {
  return `Code filled in, ${digits} digits.`;
}

export type CodeCellsProps = {
  value: string;
  onChangeText: (next: string) => void;
  /** Message for a rejected code. Draws the error border and the message under the cells. */
  error: string | null;
  /** Changes when a verify was rejected; the cells shake once per change (not under Reduce Motion). */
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
  const { scaleFor } = useTextScale();
  const window = useWindowDimensions();
  const [focused, setFocused] = useState(false);
  // Until the first layout pass reports the real width, assume the screen's content width.
  const [measured, setMeasured] = useState<number | null>(null);
  const { cells, a11yValue } = codeCellModel(value, focused);
  const metrics = codeCellMetrics(scaleFor('value'), SIZING);
  const available = measured ?? Math.max(0, window.width - 2 * L.frame.gutter);
  const layout = codeCellLayout(cells.length, available, metrics);
  const blockHeight = layout.rows * metrics.height + (layout.rows - 1) * t.space.s8;

  // A paste or autofill adds several digits at once; their cells pop one after another instead of together, and a
  // screen reader hears once that the code was filled in.
  const filledBefore = useRef(value.length);
  const burstFrom = value.length - filledBefore.current > 1 ? filledBefore.current : null;
  const burstDigits = burstFrom !== null ? Math.min(value.length, cells.length) : null;
  useEffect(() => { filledBefore.current = value.length; });
  useEffect(() => {
    if (burstDigits !== null) AccessibilityInfo.announceForAccessibility(codeFilledAnnouncement(burstDigits));
  }, [burstDigits]);

  const onLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    setMeasured((last) => (last !== null && Math.abs(last - width) < 1 ? last : width));
  };

  return (
    <View onLayout={onLayout} testID={`${testID}-frame`}>
      <Shake trigger={shakeKey || null}>
        <View testID={testID} style={[s.block, { height: blockHeight }]}>
          <View testID={`${testID}-cells`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none"
            style={[s.cells, { width: layout.width, columnGap: layout.gap, rowGap: t.space.s8 }]}>
            {cells.map((cell, index) => (
              <Cell key={index} cell={cell} invalid={!!error} reduce={reduce} width={layout.cell} height={metrics.height}
                testID={`${testID}-cell-${index}`}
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

function Cell({ cell, invalid, reduce, delay, width, height, testID }: {
  cell: CodeCell; invalid: boolean; reduce: boolean; delay: number; width: number; height: number; testID: string;
}) {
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
  const next = cell.state === 'next';
  return (
    <Reanimated.View testID={testID}
      style={[s.cell, { width, height }, next && s.cellNext, invalid && s.cellInvalid, pop]}>
      {cell.char !== null ? <Txt role="value" style={s.digit}>{cell.char}</Txt> : null}
      {/* The focused cell shows where the next digit lands; steady, so it adds no motion. */}
      {next && !invalid ? <View testID={`${testID}-caret`} style={[s.caret, { height: Math.round(height / 2) }]} /> : null}
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  block: { alignItems: 'center' },
  cells: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  cell: {
    borderRadius: t.radius.small, borderCurve: 'continuous',
    borderWidth: t.stroke.control, borderColor: t.color.controlBorder, backgroundColor: t.color.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  cellNext: { borderWidth: t.stroke.focus, borderColor: t.color.action, backgroundColor: t.color.selection },
  cellInvalid: { borderWidth: t.stroke.focus, borderColor: t.color.error },
  caret: { width: t.stroke.focus, borderRadius: t.stroke.focus, backgroundColor: t.color.action },
  digit: { fontVariant: ['tabular-nums'] },
  input: {
    position: 'absolute', top: t.space.s0, right: t.space.s0, bottom: t.space.s0, left: t.space.s0,
    color: t.color.transparent,
  },
});
