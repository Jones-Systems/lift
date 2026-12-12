import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation, useAnimatedProps, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { timingConfig } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Session } from '../contract';
import { colors, figures, gutter, print, theme } from './print';

const Stripe = Animated.createAnimatedComponent(Path);
const inks = [colors.mustard, colors.tomato, colors.pool, colors.peach, '#A9CFAA', '#FFF5D8'];

export function laneColor(index: number) {
  return inks[index % inks.length];
}

/** All lanes share one draw clock and a common spacing for reps within this workout. */
function Lane({ index, count, color, reps, peak, clock }: {
  index: number; count: number; color: string; reps: number; peak: number; clock: SharedValue<number>;
}) {
  const pitch = Math.min(46, 124 / count);
  const width = pitch * 0.82;
  const r = 181 - pitch * (index + 0.5);
  const length = 48 + Math.PI * r / 2;
  const stroke = useAnimatedProps(() => {
    const progress = Math.max(0, Math.min(1, clock.value * 1.4 - 0.4 * index / count));
    return { strokeDashoffset: length * (1 - progress) };
  });
  const ticks = Array.from({ length: reps }, (_, rep) => {
    const angle = (rep + 1) * Math.PI / (2 * (peak + 1));
    const x = -Math.cos(angle);
    const y = -Math.sin(angle);
    return `M${204 + x * r} ${188 + y * r}l${x * width * 0.56} ${y * width * 0.56}`;
  });
  return (
    <G>
      <Stripe d={`M${204-r} 212 V188 A${r} ${r} 0 0 1 204 ${188-r} H228`} fill="none"
        stroke={color} strokeWidth={width} strokeDasharray={[length, length]} animatedProps={stroke} />
      <Path d={ticks.join(' ')} fill="none" stroke={theme.ink} strokeWidth={Math.min(3, r * 0.76 / peak)} />
    </G>
  );
}

export function SetTrack({ session, order, width, reduced }: {
  session: Session; order: string[]; width: number; reduced: boolean;
}) {
  const { entries } = session;
  const reps = entries.reduce((sum, e) => sum + e.reps, 0);
  const peak = entries.reduce((max, e) => Math.max(max, e.reps), 1);
  const systemReduced = useReduceMotion();
  const still = systemReduced || reduced;
  const clock = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) {
      clock.value = 1;
      return;
    }
    clock.value = withTiming(1, timingConfig(400, false));
    return () => cancelAnimation(clock);
  }, [clock, still]);
  const size = Math.floor(Math.min(width * 0.31, (width * 0.45 - gutter) / (String(reps).length * 0.58)));

  return (
    <View style={s.poster}>
      <View style={s.total} accessible accessibilityLabel={`${reps} ${reps === 1 ? 'rep' : 'reps'} in total`}>
        <Text maxFontSizeMultiplier={1.1} style={[s.number, { fontSize: size, lineHeight: size + 8 }]}>{reps}</Text>
        <Text style={[print.strong, s.light]}>{reps === 1 ? 'rep' : 'reps'}</Text>
      </View>
      <View style={s.drawing} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width="100%" height="100%" viewBox="0 0 228 212" preserveAspectRatio="xMaxYMax meet">
          {entries.map((entry, i) => (
            <Lane key={i} index={i} count={entries.length} reps={entry.reps} peak={peak}
              color={laneColor(order.indexOf(entry.moveId))} clock={clock} />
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
  drawing: { width: `${v3.percent.p55}%` as const, aspectRatio: 228 / 212, alignSelf: 'flex-end' },
});
