// How Precision Grid moves: waves through a lattice, and one red dot that glides. With reduced motion on, everything is
// simply in its final place. Nothing here ever hides content or holds up a tap.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Reanimated, { cubicBezier } from 'react-native-reanimated';
import { useStage } from '../session/stage';
import { M } from './tokens';

export const swellCurve = cubicBezier(...M.swellCurve);
export const glideCurve = cubicBezier(...M.glideCurve);
export const outCurve = cubicBezier(...M.out);

type MoveProps = { children?: ReactNode; style?: StyleProp<ViewStyle>; delay?: number; when?: boolean; testID?: string };

/** Swells into place from a small dot. For marks and pictures, not for sentences. */
export function Swell({ children, style, delay = 0, when = true, testID }: MoveProps) {
  const { reduceMotion } = useStage();
  return (
    <Reanimated.View testID={testID} style={[style, !reduceMotion && when && {
      animationName: { from: { transform: [{ scale: 0.2 }] }, to: { transform: [{ scale: 1 }] } },
      animationDuration: M.swell, animationDelay: delay, animationTimingFunction: swellCurve, animationFillMode: 'backwards',
    }]}>{children}</Reanimated.View>
  );
}

/** Slides along one axis of the grid by whole modules and stops exactly on it. Text stays fully visible throughout. */
export function Align({ children, style, delay = 0, x = 0, y = 0, when = true, testID }: MoveProps & { x?: number; y?: number }) {
  const { reduceMotion } = useStage();
  return (
    <Reanimated.View testID={testID} style={[style, !reduceMotion && when && {
      animationName: { from: { transform: [{ translateX: x }, { translateY: y }] }, to: { transform: [{ translateX: 0 }, { translateY: 0 }] } },
      animationDuration: M.glide, animationDelay: delay, animationTimingFunction: outCurve, animationFillMode: 'backwards',
    }]}>{children}</Reanimated.View>
  );
}

/** Glides to a new place whenever `x` or `y` changes, rather than being redrawn there. */
export function Glide({ children, style, x = 0, y = 0, scale = 1 }: MoveProps & { x?: number; y?: number; scale?: number }) {
  const { reduceMotion } = useStage();
  return (
    <Reanimated.View pointerEvents="none" style={[style, { transform: [{ translateX: x }, { translateY: y }, { scale }] }, !reduceMotion && {
      transitionProperty: 'transform', transitionDuration: M.glide, transitionTimingFunction: glideCurve,
    }]}>{children}</Reanimated.View>
  );
}

/** Counts to `to` once `when` is true, continuing from the number already shown. */
export function useCount(to: number, when = true): number {
  const { reduceMotion } = useStage();
  const [shown, setShown] = useState(to);
  const from = useRef(0);
  useEffect(() => {
    if (!when || reduceMotion) { setShown(to); from.current = to; return undefined; }
    const start = from.current;
    const began = Date.now();
    let frame = 0;
    const tick = () => {
      const part = Math.min(1, (Date.now() - began) / M.count);
      setShown(start + (to - start) * (1 - (1 - part) ** 4));
      if (part < 1) frame = requestAnimationFrame(tick);
      else from.current = to;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, when, reduceMotion]);
  return shown;
}
