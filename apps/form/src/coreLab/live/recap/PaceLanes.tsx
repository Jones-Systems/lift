import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation, useAnimatedProps, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import type { PerformedSet } from '../../../api/domain';
import { timingConfig } from '../../../features/shared/motion';
import { plural } from '../../../features/training/model';
import { laneColor } from '../../pace/SetTrack';
import { figures, gutter, print, theme } from '../../pace/print';

const Stripe = Animated.createAnimatedComponent(Path);

function Lane({ index, count, color, reps, peak, clock }: {
  index: number; count: number; color: string; reps: number; peak: number; clock: SharedValue<number>;
}) {
  const pitch = Math.min(46, 124 / count);
  const radius = 181 - pitch * (index + 0.5);
  const arc = Math.PI * radius / 2;
  const length = arc + 48;
  const drawing = useAnimatedProps(() => {
    const progress = Math.max(0, Math.min(1, clock.value * 1.4 - 0.4 * index / count));
    return { strokeDashoffset: length * (1 - progress) };
  });
  const step = arc / (peak + 1);
  const tick = Math.min(3, step / 2);
  const bend = `V188 A${radius} ${radius} 0 0 1 204 ${188 - radius}`;
  return (
    <G fill="none">
      <Stripe d={`M${204 - radius} 212 ${bend} H228`} stroke={color} strokeWidth={pitch * 0.82}
        strokeDasharray={[length, length]} animatedProps={drawing} />
      <Path d={`M${204 - radius} 188 ${bend}`} stroke={theme.ink} strokeWidth={pitch * 0.48}
        strokeDasharray={[0, step - tick / 2, ...Array.from({ length: reps }, () => [tick, step - tick]).flat(), 0, length]} />
    </G>
  );
}

export function PaceLanes({ sets, order, width, reduced, reps }: {
  sets: PerformedSet[]; order: string[]; width: number; reduced: boolean; reps: number;
}) {
  const clock = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    clock.value = reduced ? 1 : withTiming(1, timingConfig(400, false));
    return () => cancelAnimation(clock);
  }, [clock, reduced]);

  const peak = Math.max(...sets.map(set => set.reps), 1);
  const size = Math.floor(Math.min(width * 0.31, (width * 0.45 - gutter) / (String(reps).length * 0.6)));
  return (
    <View style={s.poster}>
      <View style={s.total} accessible accessibilityLabel={plural(reps, 'rep', 'reps')}>
        <Text style={[s.number, { fontSize: size, lineHeight: size + 8 }]} maxFontSizeMultiplier={1.1}>{reps}</Text>
        <Text style={[print.strong, s.light]}>{reps === 1 ? 'rep' : 'reps'}</Text>
      </View>
      <View style={s.track} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width="100%" height="100%" viewBox="0 0 228 212" preserveAspectRatio="xMaxYMax meet">
          {sets.map((set, index) => (
            <Lane key={set.id} index={index} count={sets.length} reps={set.reps} peak={peak}
              color={laneColor(order.indexOf(set.occurrenceId))} clock={clock} />
          ))}
        </Svg>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  poster: { backgroundColor: theme.ink, flexDirection: 'row', alignItems: 'center' },
  total: { width: `${v3.percent.p45}%` as const, paddingLeft: gutter, paddingVertical: v3.space.s16 },
  number: { fontFamily: figures, color: theme.paper, letterSpacing: v3.tracking.tight200, fontVariant: ['tabular-nums'] },
  light: { color: theme.paper },
  track: { width: `${v3.percent.p55}%` as const, aspectRatio: 228 / 212, alignSelf: 'flex-end' },
});
