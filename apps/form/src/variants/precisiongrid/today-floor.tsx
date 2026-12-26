// The floor the figure stands on: rows of dots that grow toward you. Now and then a ring runs out through them from
// under the figure's feet, like a drop in water, and then the floor lies still. Give it a new `key` to start again.
import { useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { useStage } from '../session/stage';
import { FLOOR as F } from './today.tokens';
import { M, R } from './tokens';

const wave = {
  '0%': { transform: [{ scale: 1 }], backgroundColor: F.calm }, '3.5%': { transform: [{ scale: F.crest }], backgroundColor: F.high },
  '9%': { transform: [{ scale: 1 }], backgroundColor: F.calm }, '100%': { transform: [{ scale: 1 }], backgroundColor: F.calm },
};

/** `from` is where the feet are, measured across the floor. */
export function Floor({ width, from, rows = F.rows.length, style }: { width: number; from: number; rows?: number; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useStage();
  const dots = useMemo(() => F.rows.slice(0, rows).flatMap((row, index) => {
    const left = Math.floor(from / row.gap);
    const count = left + Math.floor((width - from) / row.gap) + 1;
    return Array.from({ length: count }, (_, column) => {
      const x = from + (column - left) * row.gap;
      const y = index * F.rise + row.size / 2;
      return { key: `${index}:${column}`, x: x - row.size / 2, y: y - row.size / 2, size: row.size, delay: Math.round(Math.hypot(x - from, y * 3) * F.step / 10) * M.waveStep / 2 };
    });
  }), [width, from, rows]);
  return (
    <View pointerEvents="none" style={[{ width }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {dots.map((dot) => (
        <Reanimated.View key={dot.key} style={[s.dot, { left: dot.x, top: dot.y, width: dot.size, height: dot.size }, !reduceMotion && {
          animationName: wave, animationDuration: F.period, animationDelay: dot.delay, animationIterationCount: F.waves, animationTimingFunction: 'ease-in-out',
        }]} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({ dot: { position: 'absolute', borderRadius: R.full, backgroundColor: F.calm } });
