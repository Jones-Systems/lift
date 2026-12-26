// Dots: the one shape of Precision Grid. A field, a score of sets, and a single dot that changes size and colour.
import { memo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { useStage } from '../session/stage';
import { swellCurve } from './motion';
import { C, M, SIZE } from './tokens';

/** One dot. Changing `scale` or `color` swells it there, `delay` ms later, which is what makes waves. */
export const Dot = memo(function Dot({ size = SIZE.dot, scale = 1, color = C.ink, ring, delay = 0, enter, breathe, style }: {
  size?: number; scale?: number; color?: string; ring?: string; delay?: number;
  /** Swell in when first drawn. */
  enter?: boolean;
  /** Slow, endless swelling. Use on a few dots at a time. */
  breathe?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { reduceMotion } = useStage();
  return (
    <Reanimated.View pointerEvents="none" style={[
      { width: size, height: size, borderRadius: size, backgroundColor: color, transform: [{ scale }] },
      ring ? { borderWidth: Math.max(2, size / 7), borderColor: ring } : null, style,
      !reduceMotion && {
        transitionProperty: ['transform', 'backgroundColor', 'borderColor'], transitionDuration: M.swell, transitionDelay: delay, transitionTimingFunction: swellCurve,
      },
      !reduceMotion && enter && {
        animationName: { from: { transform: [{ scale: 0 }] }, to: { transform: [{ scale }] } },
        animationDuration: M.swell, animationDelay: delay, animationTimingFunction: swellCurve, animationFillMode: 'backwards',
      },
      !reduceMotion && breathe && {
        animationName: { '0%': { transform: [{ scale }] }, '50%': { transform: [{ scale: scale * 1.35 }] }, '100%': { transform: [{ scale }] } },
        animationDuration: M.breath, animationDelay: delay, animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out',
      },
    ]} />
  );
});

export type Cell = { scale: number; color: string; ring?: string };
/**
 * A lattice of dots. `cell` says how each one looks; when the answer changes, the change travels out from `origin`
 * (a column and row) as a wave. Keep a field under about 160 dots so it stays smooth on a phone.
 */
export function DotField({ columns, rows, size, gap, cell, origin = [0, 0], enter, breathe, style }: {
  columns: number; rows: number; size: number; gap: number; cell: (column: number, row: number) => Cell;
  origin?: readonly [number, number]; enter?: boolean; breathe?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View pointerEvents="none" style={[{ gap }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {Array.from({ length: rows }, (_, row) => (
        <View key={row} style={{ flexDirection: 'row', gap }}>
          {Array.from({ length: columns }, (__, column) => {
            const look = cell(column, row);
            return <Dot key={column} size={size} scale={look.scale} color={look.color} ring={look.ring} enter={enter} breathe={breathe}
              delay={Math.round(Math.hypot(column - origin[0], row - origin[1]) * M.waveStep)} />;
          })}
        </View>
      ))}
    </View>
  );
}
