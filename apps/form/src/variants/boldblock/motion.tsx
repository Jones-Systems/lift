// How Bold Block moves: weight. Things fall, flatten, bounce and settle; colour floods in from where you touched.
// With reduced motion on, everything is simply in its final place. Nothing here ever hides content or holds up a tap.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import Reanimated, { cubicBezier } from 'react-native-reanimated';
import { useStage } from '../session/stage';
import { M } from './tokens';

const overshoot = cubicBezier(...M.overshoot);
const fall = cubicBezier(...M.fall);
const out = cubicBezier(...M.out);

/** Drops from above, squashes on landing, springs up and settles. The foot of the block stays put while it squashes. */
const dropFrames = (from: number, tilt: number) => ({
  '0%': { transform: [{ translateY: -from }, { rotate: `${tilt}deg` }, { scaleX: 0.94 }, { scaleY: 1.08 }], animationTimingFunction: fall },
  '48%': { transform: [{ translateY: 0 }, { rotate: '0deg' }, { scaleX: 1.16 }, { scaleY: 0.78 }], animationTimingFunction: out },
  '66%': { transform: [{ translateY: -from * 0.09 }, { rotate: `${-tilt * 0.25}deg` }, { scaleX: 0.95 }, { scaleY: 1.07 }], animationTimingFunction: fall },
  '84%': { transform: [{ translateY: 0 }, { rotate: '0deg' }, { scaleX: 1.04 }, { scaleY: 0.96 }] },
  '100%': { transform: [{ translateY: 0 }, { rotate: '0deg' }, { scaleX: 1 }, { scaleY: 1 }] },
} as const);

type MoveProps = { children?: ReactNode; style?: StyleProp<ViewStyle>; delay?: number; when?: boolean; testID?: string };

/** A block landing. Change `key` to land it again. `when={false}` keeps it resting in place until its section is seen. */
export function Drop({ children, style, delay = 0, from = 120, tilt = 6, when = true, testID }: MoveProps & { from?: number; tilt?: number }) {
  const { reduceMotion } = useStage();
  return (
    <Reanimated.View testID={testID} style={[{ transformOrigin: 'bottom' }, style, !reduceMotion && when && {
      animationName: dropFrames(from, tilt), animationDuration: M.drop, animationDelay: delay, animationFillMode: 'backwards',
    }]}>{children}</Reanimated.View>
  );
}

/** Grows up from its foot past full height and settles: chart towers and anything that stands. */
export function Grow({ children, style, delay = 0, when = true, testID }: MoveProps) {
  const { reduceMotion } = useStage();
  return (
    <Reanimated.View testID={testID} style={[{ transformOrigin: 'bottom' }, style, !reduceMotion && when && {
      animationName: { '0%': { transform: [{ scaleY: 0.08 }, { scaleX: 1.12 }] }, '100%': { transform: [{ scaleY: 1 }, { scaleX: 1 }] } },
      animationDuration: M.drop, animationDelay: delay, animationTimingFunction: overshoot, animationFillMode: 'backwards',
    }]}>{children}</Reanimated.View>
  );
}

/** A quick swell in place: a reaction to something you just did. Change `key` to play it again. */
export function Pop({ children, style, delay = 0, when = true, testID }: MoveProps) {
  const { reduceMotion } = useStage();
  return (
    <Reanimated.View testID={testID} style={[style, !reduceMotion && when && {
      animationName: { '0%': { transform: [{ scale: 0.6 }] }, '100%': { transform: [{ scale: 1 }] } },
      animationDuration: M.pop, animationDelay: delay, animationTimingFunction: overshoot, animationFillMode: 'backwards',
    }]}>{children}</Reanimated.View>
  );
}

/** Slides in from one side with a heavy stop. Used between exercises and for sets, which go sideways. */
export function Shove({ children, style, delay = 0, from = 80, when = true, testID }: MoveProps & { from?: number }) {
  const { reduceMotion } = useStage();
  return (
    <Reanimated.View testID={testID} style={[style, !reduceMotion && when && {
      animationName: { '0%': { transform: [{ translateX: from }, { skewX: `${from > 0 ? -5 : 5}deg` }] }, '100%': { transform: [{ translateX: 0 }, { skewX: '0deg' }] } },
      animationDuration: M.slide, animationDelay: delay, animationTimingFunction: overshoot, animationFillMode: 'backwards',
    }]}>{children}</Reanimated.View>
  );
}

/** A sheet coming up with some weight behind it. */
export function Rise({ children, style }: MoveProps) {
  const { reduceMotion, height } = useStage();
  return (
    <Reanimated.View style={[style, {
      animationName: reduceMotion ? { from: { opacity: 0 }, to: { opacity: 1 } }
        : { from: { transform: [{ translateY: height * 0.6 }] }, to: { transform: [{ translateY: 0 }] } },
      animationDuration: reduceMotion ? M.calm : M.slide, animationTimingFunction: out,
    }]}>{children}</Reanimated.View>
  );
}

/**
 * A colour that floods its container from a point when `color` changes. The old colour stays underneath until it is
 * covered, so text on top is never without a background. Put it first inside a View with `overflow: 'hidden'`.
 */
export function Flood({ color, x = 0.5, y = 0.8 }: { color: string; x?: number; y?: number }) {
  const { reduceMotion, width, height } = useStage();
  const previous = useRef(color);
  const [under, setUnder] = useState(color);
  useEffect(() => {
    if (previous.current === color) return undefined;
    setUnder(previous.current);
    previous.current = color;
    const id = setTimeout(() => setUnder(color), M.flood);
    return () => clearTimeout(id);
  }, [color]);
  const size = Math.hypot(width, height) * 2;
  const flooding = !reduceMotion && under !== color;
  return (
    <View pointerEvents="none" style={[FILL, { backgroundColor: under, overflow: 'hidden' }]}>
      <Reanimated.View key={color} style={[{ position: 'absolute', width: size, height: size, borderRadius: size, left: width * x - size / 2, top: height * y - size / 2, backgroundColor: color },
        flooding && { animationName: { from: { transform: [{ scale: 0 }] }, to: { transform: [{ scale: 1 }] } }, animationDuration: M.flood, animationTimingFunction: out }]} />
    </View>
  );
}
const FILL = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

/** Counts up to `to` once `when` is true. It starts most of the way there, so the number is never misleading for long. */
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
export type CountTextProps = TextProps;
