// The counter above a question: "You · 1 of 8" and a progress bar. The bar is hidden from assistive tech (the
// label already says the position). Built from `ProgressBar` and `stepPosition()`, so it stays valid until the
// shared step-progress component lands. At Large the label sits on its own line above the bar.
import { tokens as v3 } from '../../shared/editions.tokens';
import { StyleSheet, View } from 'react-native';
import { useLiveDesign } from '../../../coreLab/live/context';
import { Txt } from '../../../variants/a/primitives';
import { useTextScale } from '../../../variants/a/theme';
import { ProgressBar } from '../../shared/motionPrimitives';
import { Gutter } from '../../shared/ui';
import { t } from '../../shared/tokens';
import { stepPosition, type OnboardingScreenV2 } from '../flow';

export function StepCounter({ screen }: { screen: OnboardingScreenV2 }) {
  const theme = useLiveDesign()?.theme;
  const { large } = useTextScale();
  const position = stepPosition(screen);
  if (!position) return null;
  if (theme) {
    return (
      <Gutter style={[s.row, large && s.column, s.live]}>
        <Txt role="meta" testID="a-step" style={{ color: theme.muted, fontFamily: theme.bold }}>{position.label}</Txt>
        <View testID="a-step-bar" style={[s.track, !large && s.bar]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: position.total }, (_, i) => (
            <View key={i} style={[s.segment, theme.id === 'pace' && s.lane, theme.id === 'grove' && s.leaf,
              { backgroundColor: i < position.question ? theme.action : theme.line }]} />
          ))}
        </View>
      </Gutter>
    );
  }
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
  live: { paddingVertical: v3.space.s8, flexWrap: 'wrap' },
  track: { flexDirection: 'row', gap: v3.space.s4, minWidth: v3.size.pt96 },
  segment: { height: v3.size.pt6, borderRadius: v3.radius.r4, flex: 1 },
  lane: { height: v3.size.pt8, borderRadius: 0, transform: [{ skewX: '-14deg' }] },
  leaf: { height: v3.size.pt9, borderRadius: 0, borderTopLeftRadius: v3.radius.r8, borderBottomRightRadius: v3.radius.r8 },
});
