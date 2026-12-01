// The active-workout strip that sits above the tab bar while a session runs: the movement, the set, the rest
// countdown and a way back. One element for assistive tech, and a navigation target, so it is a class B press
// (colour and the card press, scale 0.98 or settle). The host owns the clock and passes `restRemaining` with the
// `restTotal` it started from; the ring drains linearly, which keeps moving under Reduce Motion because it is
// progress, not decoration. At Large the word "Resume" drops and the chevron stays.
//
// The live rest time is never cut. At Large (or a large system text scale) it is its own first line and the lines
// around it wrap, so the strip grows taller (`minHeight`, not `height`); at Standard it shares the set line, which
// may wrap to a second line instead of truncating.
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../icons';
import { ProgressRing } from '../../motionPrimitives';
import { PressSurface } from '../press';
import { useFormTheme } from '../theme';
import { elevation, highlight, textSizeThreshold } from '../tokens';
import { useAccessoryTuck } from './accessory';
import { SystemText } from './Text';

/** Between sets the strip counts sets; while resting the host says how long the rest is, which drives the ring. */
type RestProps =
  | { restRemaining?: null; restTotal?: undefined }
  | {
    /** Seconds left in the rest. */
    restRemaining: number;
    /** Length of the rest the countdown started from, in seconds. Required while resting: the ring drains against it. */
    restTotal: number;
  };

export type WorkoutStripProps = RestProps & {
  movement: string;
  /** The set in progress, counted from 1. */
  set: number;
  totalSets: number;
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

/** What assistive tech reads for the strip. The hint ("Double tap to return.") is separate, so it never changes with the countdown. */
export function workoutStripLabel({ movement, set, totalSets, restRemaining }: Pick<WorkoutStripProps, 'movement' | 'set' | 'totalSets' | 'restRemaining'>): string {
  const rest = restRemaining == null ? '' : `, resting ${Math.max(0, Math.ceil(restRemaining))} seconds`;
  return `Workout in progress. ${movement}, set ${set} of ${totalSets}${rest}.`;
}

export function WorkoutStrip({ movement, set, totalSets, restRemaining, restTotal, detail, onResume, testID = 'system-workout-strip' }: WorkoutStripProps) {
  const { color, density, radius, large, fontScale, advanced } = useFormTheme();
  const tuck = useAccessoryTuck();
  const resting = restRemaining != null;
  // A host that leaves `restTotal` out still gets a draining ring: it drains against the longest value seen in this rest.
  const longest = useRef(0);
  longest.current = resting ? Math.max(longest.current, restRemaining) : 0;
  const total = Math.max(1, restTotal ?? longest.current);
  const progress = resting ? restRemaining / total : set / Math.max(1, totalSets);
  const ringSize = density.workoutStripHeight - density.targetGap * 2 + 4;
  const stacked = large || fontScale >= textSizeThreshold.large;
  const restLine = resting ? `Rest ${formatRest(restRemaining)}` : null;
  const sub = [`Set ${set} of ${totalSets}`, stacked ? null : restLine, advanced ? detail : null].filter(Boolean).join(' · ');
  return (
    <PressSurface
      kind="card"
      elevation="e1"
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
      accessibilityLabel={workoutStripLabel({ movement, set, totalSets, restRemaining })}
      accessibilityHint="Double tap to return."
      testID={testID}
    >
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ProgressRing
          testID={`${testID}-ring`}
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
      <View testID={`${testID}-text`} style={styles.text}>
        {stacked && restLine ? <SystemText role="bodyStrong" tone="action">{restLine}</SystemText> : null}
        <SystemText role="bodyStrong" numberOfLines={stacked ? 2 : 1}>{movement}</SystemText>
        <SystemText role="meta" tone="secondary" numberOfLines={stacked ? 3 : 2}>{sub}</SystemText>
      </View>
      {large ? null : <SystemText role="bodyStrong" tone="action">Resume</SystemText>}
      <Icon name="chevron-right" size={density.icon - 2} color={color.action} />
    </PressSurface>
  );
}

const styles = StyleSheet.create({
  text: { flex: 1, minWidth: 0 },
});
