// The counter above a question: "You · 1 of 8" and a progress bar. The bar is hidden from assistive tech (the
// label already says the position). Built from `ProgressBar` and `stepPosition()`, so it stays valid until the
// shared step-progress component lands. At Large the label sits on its own line above the bar.
import { StyleSheet, View } from 'react-native';
import { Txt } from '../../../variants/a/primitives';
import { useTextScale } from '../../../variants/a/theme';
import { ProgressBar } from '../../shared/motionPrimitives';
import { t } from '../../shared/tokens';
import { stepPosition, type OnboardingScreenV2 } from '../flow';

export function StepCounter({ screen }: { screen: OnboardingScreenV2 }) {
  const { large } = useTextScale();
  const position = stepPosition(screen);
  if (!position) return null;
  return (
    <View style={[s.row, large && s.column]}>
      <Txt role="meta" tone="secondary" testID="a-step">{position.label}</Txt>
      <View style={s.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ProgressBar progress={position.question / position.total} height={t.space.s4} testID="a-step-bar" />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space.s12 },
  column: { flexDirection: 'column', alignItems: 'stretch', gap: t.space.s8 },
  bar: { flex: 1 },
});
