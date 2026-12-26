// Red is one dot. When a set is logged it grows from the button until it fills the phone, and when rest is over it
// gathers back into the dot that marks where you are. Both sit over the page without catching a tap, and then go away.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { useStage } from '../session/stage';
import { glideCurve, outCurve } from './motion';
import { C, R } from './tokens';
import { W } from './workout.tokens';

export type Point = { x: number; y: number };

/** `at` is measured from the top left of the page, below the status bar. */
export function RedWave({ kind, at, dot }: { kind: 'flood' | 'gather'; at: Point; dot: number }) {
  const { width, height, top, reduceMotion } = useStage();
  const [over, setOver] = useState(false);
  const time = W[kind];
  useEffect(() => {
    const id = setTimeout(() => setOver(true), time);
    return () => clearTimeout(id);
  }, [time]);
  if (over || reduceMotion) return null;
  const reach = Math.hypot(Math.max(at.x, width - at.x), Math.max(at.y + top, height - at.y));
  const small = dot / (reach * 2);
  const flood = kind === 'flood';
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { top: -top, backgroundColor: flood ? C.page : C.clear }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Reanimated.View style={[{ position: 'absolute', width: reach * 2, height: reach * 2, left: at.x - reach, top: at.y + top - reach, borderRadius: R.full * 2, backgroundColor: C.red }, {
        animationName: { from: { transform: [{ scale: flood ? small : 1 }] }, to: { transform: [{ scale: flood ? 1 : small }] } },
        animationDuration: time, animationTimingFunction: flood ? outCurve : glideCurve, animationFillMode: 'both',
      }]} />
    </View>
  );
}
