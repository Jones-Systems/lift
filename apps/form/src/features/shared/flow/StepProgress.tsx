// A thin step indicator for any multi-step flow: one hairline segment per step, filled up to the current one,
// announced as a single "Step 3 of 9". Takes no flow-specific props, so any multi-step journey can use it.
// Changes are instant: a frequent control never travels.
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Txt } from '../../../variants/a/primitives';
import { t } from '../tokens';

export type StepProgressProps = {
  /** The current step, counting from 1. Clamped into 1…total. */
  step: number;
  total: number;
  /** Also print "Step 3 of 9" above the bar (large text, or screens with no other step label). */
  showLabel?: boolean;
  /** Overrides the spoken text, which is "Step 3 of 9". */
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/** Normalises the inputs so a bad count never draws a negative or empty bar. */
export function resolveStep(step: number, total: number): { step: number; total: number } {
  const count = Math.max(1, Math.floor(Number.isFinite(total) ? total : 1));
  const at = Math.min(count, Math.max(1, Math.floor(Number.isFinite(step) ? step : 1)));
  return { step: at, total: count };
}

/** "Step 3 of 9". */
export function stepText(step: number, total: number): string {
  const resolved = resolveStep(step, total);
  return `Step ${resolved.step} of ${resolved.total}`;
}

export function StepProgress({ step, total, showLabel, accessibilityLabel, testID, style }: StepProgressProps) {
  const resolved = resolveStep(step, total);
  const text = accessibilityLabel ?? stepText(step, total);
  // The label says "Step 3 of 9" once. A value carrying the same words, or a percentage, would be read out again.
  return (
    <View testID={testID} accessible accessibilityRole="progressbar" accessibilityLabel={text} style={[s.root, style]}>
      {showLabel ? <Txt role="meta" tone="secondary" importantForAccessibility="no" accessibilityElementsHidden>{stepText(step, total)}</Txt> : null}
      <View style={s.track} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {Array.from({ length: resolved.total }, (_, index) => (
          <View key={index} testID={testID ? `${testID}-segment-${index + 1}` : undefined}
            style={[s.segment, index < resolved.step ? s.done : s.todo]} />
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { gap: t.space.s8, alignSelf: 'stretch' },
  track: { flexDirection: 'row', gap: t.space.s4 },
  segment: { flex: 1, height: t.space.s4, borderRadius: t.radius.capsule },
  done: { backgroundColor: t.color.action },
  todo: { backgroundColor: t.color.line },
});
