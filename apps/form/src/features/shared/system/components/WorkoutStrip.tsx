// The active-workout strip that sits above the tab bar while a session runs: the movement, the set, the rest
// countdown and a way back. One element for assistive tech, and a navigation target, so it is a class B press
// (colour and scale 0.98). The host owns the clock and passes `restRemaining`; the ring drains linearly, which
// keeps moving under Reduce Motion because it is progress, not decoration. At Large the word "Resume" drops and
// the chevron stays.
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../icons';
import { ProgressRing } from '../../motionPrimitives';
import { PressSurface } from '../press';
import { useFormTheme } from '../theme';
import { elevation, highlight } from '../tokens';
import { useAccessoryTuck } from './accessory';
import { SystemText } from './Text';

export type WorkoutStripProps = {
  movement: string;
  /** The set in progress, counted from 1. */
  set: number;
  totalSets: number;
  /** Seconds left in the rest, or null/undefined between sets. */
  restRemaining?: number | null;
  /** Length of the rest the countdown started from; drives the ring. Defaults to `restRemaining`. */
  restTotal?: number;
  /** Extra detail for Advanced mode ("8 × 16 kg"). Shown after the set. */
  detail?: string;
  onResume: () => void;
  testID?: string;
};

/** `0:42`, `1:05`. Negative or fractional input is clamped and rounded up so the display never shows 0:00 early. */
export function formatRest(seconds: number): string {
  const whole = Math.max(0, Math.ceil(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** What assistive tech reads for the strip. */
export function workoutStripLabel({ movement, set, totalSets, restRemaining }: Pick<WorkoutStripProps, 'movement' | 'set' | 'totalSets' | 'restRemaining'>): string {
  const rest = restRemaining == null ? '' : `, resting ${Math.max(0, Math.ceil(restRemaining))} seconds`;
  return `Workout in progress. ${movement}, set ${set} of ${totalSets}${rest}.`;
}

export function WorkoutStrip({ movement, set, totalSets, restRemaining, restTotal, detail, onResume, testID = 'system-workout-strip' }: WorkoutStripProps) {
  const { color, density, radius, large, advanced } = useFormTheme();
  const tuck = useAccessoryTuck();
  const resting = restRemaining != null;
  const total = Math.max(1, restTotal ?? restRemaining ?? 1);
  const progress = resting ? (restRemaining ?? 0) / total : set / Math.max(1, totalSets);
  const ringSize = density.workoutStripHeight - density.targetGap * 2 + 4;
  const sub = [`Set ${set} of ${totalSets}`, resting ? `Rest ${formatRest(restRemaining ?? 0)}` : null, advanced ? detail : null].filter(Boolean).join(' · ');
  return (
    <PressSurface
      kind="card"
      tint={color.surfaceTint}
      radius={radius.card}
      style={{
        minHeight: density.workoutStripHeight + tuck,
        flexDirection: 'row',
        alignItems: 'center',
        gap: density.stackGap,
        paddingHorizontal: density.stackGap,
        paddingTop: density.targetGap / 2,
        paddingBottom: density.targetGap / 2 + tuck,
        borderRadius: radius.card,
        backgroundColor: color.surface,
        boxShadow: `${highlight.surface}, ${elevation.e1}`,
      }}
      onPress={onResume}
      accessibilityLabel={`${workoutStripLabel({ movement, set, totalSets, restRemaining })} Double tap to return.`}
      testID={testID}
    >
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ProgressRing
          progress={progress}
          size={ringSize}
          strokeWidth={4}
          color={color.action}
          trackColor={color.selection}
          transition={{ durationMs: 1000, easing: 'linear' }}
        >
          <Icon name="timer" size={density.icon - 6} color={color.ink} />
        </ProgressRing>
      </View>
      <View style={styles.text}>
        <SystemText role="bodyStrong" numberOfLines={1}>{movement}</SystemText>
        <SystemText role="meta" tone="secondary" numberOfLines={1}>{sub}</SystemText>
      </View>
      {large ? null : <SystemText role="bodyStrong" tone="action">Resume</SystemText>}
      <Icon name="chevron-right" size={density.icon - 2} color={color.action} />
    </PressSurface>
  );
}

const styles = StyleSheet.create({
  text: { flex: 1, minWidth: 0 },
});
