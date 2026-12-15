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
const inks = [colors.mustard, colors.tomato, colors.pool, colors.peach, colors.mint, colors.chalk];

export function laneColor(index: number) {
  return inks[index % inks.length];
}

// One lane's course: up the back straight, round the bend and into the home straight.
const course = (r: number) => `M${204 - r} 212 V188 A${r} ${r} 0 0 1 204 ${188 - r} H228`;

/**
 * Where each set runs. Sets of one movement share a block of lanes; a wider
 * gap and a chalk line split one movement from the next.
 */
function lanes(moves: readonly string[]) {
  const splits = moves.filter((move, i) => i > 0 && move !== moves[i - 1]).length;
  const split = Math.min(7, 28 / Math.max(1, moves.length));
  const pitch = Math.min(46, (124 - splits * split) / Math.max(1, moves.length));
  let block = 0;
  return moves.map((move, i) => {
    const starts = i > 0 && move !== moves[i - 1];
    if (starts) block += 1;
    return { r: 181 - pitch * (i + 0.5) - split * block, pitch, starts, split };
  });
}

/** All lanes share one draw clock and a common spacing for reps within this workout. */
function Lane({ index, count, color, reps, peak, clock, r, pitch }: {
  index: number; count: number; color: string; reps: number; peak: number; clock: SharedValue<number>; r: number; pitch: number;
}) {
  const width = pitch * 0.82;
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
      <Stripe d={course(r)} fill="none"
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
  const track = lanes(entries.map(entry => entry.moveId));
  const outer = track.length ? track[0].r + track[0].pitch / 2 : 0;
  const inner = track.length ? track[track.length - 1].r - track[track.length - 1].pitch / 2 : 0;

  return (
    <View style={s.poster}>
      <View style={s.total} accessible accessibilityLabel={`${reps} ${reps === 1 ? 'rep' : 'reps'} in total`}>
        <Text maxFontSizeMultiplier={1.1} style={[s.number, { fontSize: size, lineHeight: size + 8 }]}>{reps}</Text>
        <Text style={[print.strong, s.light]}>{reps === 1 ? 'rep' : 'reps'}</Text>
      </View>
      <View style={s.drawing} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width="100%" height="100%" viewBox="0 0 228 212" preserveAspectRatio="xMaxYMax meet">
          {track.length > 0 && (
            <G>
              {/* The bed of the track and its infield sit a shade above the poster, so the lanes run on a surface. */}
              <Path d={course((outer + inner) / 2)} fill="none" stroke={colors.infield} strokeWidth={outer - inner} />
              <Path d={`${course(inner)} V212Z`} fill={colors.infield} opacity={0.6} />
              {/* Chalk: a fine line between sets and a full line where the next movement starts. */}
              {track.map(({ r, pitch, starts, split }, i) => (
                <Path key={i} d={course(r + pitch / 2 + (starts ? split / 2 : 0))} fill="none" stroke={colors.chalk}
                  strokeWidth={starts || i === 0 ? 1.6 : 0.8} opacity={starts || i === 0 ? 0.9 : 0.35} />
              ))}
              <Path d={course(inner)} fill="none" stroke={colors.chalk} strokeWidth={1.6} opacity={0.9} />
            </G>
          )}
          {entries.map((entry, i) => (
            <Lane key={i} index={i} count={entries.length} reps={entry.reps} peak={peak} r={track[i].r} pitch={track[i].pitch}
              color={laneColor(order.indexOf(entry.moveId))} clock={clock} />
          ))}
          {/* Every set starts from the same chalk line. */}
          {track.length > 0 && <Path d={`M${204 - outer} 199 H${204 - inner}`} stroke={colors.chalk} strokeWidth={2.5} />}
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
