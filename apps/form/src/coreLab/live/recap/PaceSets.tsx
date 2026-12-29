import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import type { PerformedSet } from '../../../api/domain';
import { timingConfig } from '../../../features/shared/motion';
import { plural } from '../../../features/training/model';
import { laneColor } from '../../pace/SetTrack';
import { figures, gutter, print, theme } from '../../pace/print';

const TALL = 112;

function Bar({ index, count, height, color, clock }: { index: number; count: number; height: number; color: string; clock: SharedValue<number> }) {
  const grown = useAnimatedStyle(() => ({ height: height * Math.max(0, Math.min(1, clock.value * 1.4 - 0.4 * index / count)) }));
  return <Animated.View style={[s.bar, { backgroundColor: color }, grown]} />;
}

/** The reps in all, beside one bar for each set in the colour of its exercise. */
export function PaceSets({ sets, order, width, reduced, reps }: {
  sets: PerformedSet[]; order: string[]; width: number; reduced: boolean; reps: number;
}) {
  const clock = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    clock.value = reduced ? 1 : withTiming(1, timingConfig(400, false));
    return () => cancelAnimation(clock);
  }, [clock, reduced]);

  const peak = Math.max(...sets.map(set => set.reps), 1);
  const size = Math.floor(Math.min(width * 0.24, (width * 0.45 - gutter) / (String(reps).length * 0.6)));
  return (
    <View style={s.row}>
      <View style={s.total} accessible accessibilityLabel={plural(reps, 'rep', 'reps')}>
        <Text style={[s.number, { fontSize: size, lineHeight: size * 1.1 }]} maxFontSizeMultiplier={1.1}>{reps}</Text>
        <Text style={print.strong}>{reps === 1 ? 'rep' : 'reps'}</Text>
      </View>
      <View style={s.bars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {sets.map((set, index) => (
          <Bar key={set.id} index={index} count={sets.length} height={Math.max(6, TALL * set.reps / peak)}
            color={laneColor(order.indexOf(set.occurrenceId))} clock={clock} />
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: gutter, paddingVertical: v3.space.s16 },
  total: { width: `${v3.percent.p45}%` as const },
  number: { fontFamily: figures, color: theme.ink },
  bars: { flex: 1, height: TALL, flexDirection: 'row', alignItems: 'flex-end', gap: v3.space.s4 },
  bar: { flex: 1, maxWidth: v3.space.s16, borderRadius: v3.space.s4 },
});
