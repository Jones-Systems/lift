// Streaming turn indicator: three dots that rise and settle in sequence while the coach is thinking or replying,
// always beside the words that say so. Reduce Motion: the dots hold still; the words and busy state remain.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, {
  cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { motionDistance, motionDuration, motionEasing, timingConfig } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { actionText, L, t } from '../../features/shared/tokens';
import { Txt } from '../../features/shared/ui';
import { VOICE_COPY } from './presentation';

const DOTS = [0, 1, 2] as const;
const DOT = L.dayPicker.statusSize / 2;
const LIFT = motionDistance.valueTick;
const REST = t.opacity.chromeTrack;

export function StreamingTurnIndicator({ turn, label, testID = 'voice-turn' }: {
  turn: 'thinking' | 'replying'; label?: string; testID?: string;
}) {
  const reduce = useReduceMotion();
  const text = label ?? (turn === 'thinking' ? VOICE_COPY.processing : VOICE_COPY.speaking);
  return (
    <View testID={testID} accessible accessibilityRole="progressbar" accessibilityState={{ busy: true }} accessibilityLabel={text}
      accessibilityLiveRegion="polite" style={s.row}>
      <View testID={reduce ? `${testID}-static` : `${testID}-animated`} style={s.dots}
        accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {DOTS.map(index => <Dot key={index} index={index} still={reduce} />)}
      </View>
      <Txt role="meta" tone="secondary" style={s.label}>{text}</Txt>
    </View>
  );
}

function Dot({ index, still }: { index: number; still: boolean }) {
  const phase = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(phase);
    phase.value = 0;
    if (still) return undefined;
    const step = timingConfig(motionDuration.base, false, motionEasing.inOut);
    phase.value = withDelay(index * motionDuration.stagger * 2, withRepeat(withSequence(
      withTiming(1, step), withTiming(0, step), withTiming(0, timingConfig(motionDuration.base, false, motionEasing.linear)),
    ), -1, false));
    return () => cancelAnimation(phase);
  }, [still, index, phase]);
  return <DotView phase={phase} still={still} />;
}

function DotView({ phase, still }: { phase: SharedValue<number>; still: boolean }) {
  const animated = useAnimatedStyle(() => ({
    opacity: still ? 1 : REST + (1 - REST) * phase.value,
    transform: [{ translateY: still ? 0 : -LIFT * phase.value }],
  }));
  return <Reanimated.View style={[s.dot, animated]} />;
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space.s8, minHeight: L.frame.minimumTarget, maxWidth: '100%' },
  // The words wrap beside the dots at an accessibility text size instead of running past the edge.
  label: { flexShrink: 1 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: t.space.s4, paddingTop: motionDistance.valueTick },
  dot: { width: DOT, height: DOT, borderRadius: t.radius.capsule, backgroundColor: actionText },
});
