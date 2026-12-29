// The page both flows stand on: one full-screen tone with a single soft light. The light is this look's way of moving. It travels to
// the part of the page that matters now, dims when something is uncertain and settles when it is done. It never holds anything up.
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { fadeTiming, motionEasing, timingConfig } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { GradientFill, useFlowEnv } from '../kit';
import { calm, tones, type Tone, type ToneName } from './tokens';

const ToneContext = createContext<ToneName>('deep');
export const useTone = (): Tone => tones[useContext(ToneContext)];
export function On({ tone, children }: { tone: ToneName; children: ReactNode }) {
  return <ToneContext.Provider value={tone}>{children}</ToneContext.Provider>;
}

/** Where the light falls, as shares of the page, and how strong it is: 1 is the usual strength. */
export type Light = Readonly<{ x: number; y: number; strength?: number }>;

export function Room({ tone, light, children, testID }: { tone: ToneName; light: Light; children: ReactNode; testID?: string }) {
  const c = tones[tone];
  return (
    <View testID={testID} style={[s.page, { backgroundColor: c.foot }]}>
      <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.ground}>
        <GradientFill stops={[[0, c.top, 1], [1, c.foot, 1]]} />
        <Glow light={light} color={c.glow} opacity={c.glowOpacity * calm.light.strongest} />
      </View>
      <ToneContext.Provider value={tone}>{children}</ToneContext.Provider>
    </View>
  );
}

function Glow({ light, color, opacity }: { light: Light; color: string; opacity: number }) {
  const { width, height } = useFlowEnv();
  const reduce = useReduceMotion();
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const size = Math.max(width, height * 0.5) * calm.light.size;
  const x = useSharedValue(light.x);
  const y = useSharedValue(light.y);
  const strength = useSharedValue(light.strength ?? 1);
  useEffect(() => {
    // With Reduce Motion the light only changes strength; it does not travel.
    if (reduce) { x.value = light.x; y.value = light.y; } else {
      x.value = withSpring(light.x, calm.light.spring);
      y.value = withSpring(light.y, calm.light.spring);
    }
    strength.value = withTiming(light.strength ?? 1, fadeTiming(reduce, calm.light.fadeMs));
    return () => { cancelAnimation(x); cancelAnimation(y); cancelAnimation(strength); };
  }, [light.x, light.y, light.strength, reduce, strength, x, y]);
  const style = useAnimatedStyle(() => ({ opacity: strength.value / calm.light.strongest, transform: [{ translateX: x.value * width - size / 2 }, { translateY: y.value * height - size / 2 }] }));
  return (
    <Reanimated.View pointerEvents="none" style={[s.glow, { width: size, height: size }, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={opacity} />
            <Stop offset="0.45" stopColor={color} stopOpacity={opacity * 0.42} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}-glow)`} />
      </Svg>
    </Reanimated.View>
  );
}

/** A still, soft light behind something that stands on the deep floor, so dark things on it keep their outline. */
export function SoftLight() {
  const tone = useTone();
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.behind}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={`${id}-soft`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={tone.soft} stopOpacity={calm.light.behind} />
            <Stop offset="0.35" stopColor={tone.soft} stopOpacity={calm.light.behind * 0.6} />
            <Stop offset="0.7" stopColor={tone.soft} stopOpacity={calm.light.behind * 0.16} />
            <Stop offset="1" stopColor={tone.soft} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}-soft)`} />
      </Svg>
    </View>
  );
}

/**
 * A group of the page coming into the light, once, when it first appears. It can be used from its first frame: only its own opacity
 * and a few points of travel change, and `still` leaves both alone.
 */
export function Arrive({ order = 0, still, follows, children, style, testID }: {
  order?: number; still?: boolean;
  /** Something else is on its way through this place, so this comes up just after it. */
  follows?: boolean; children: ReactNode; style?: object | null; testID?: string }) {
  const reduce = useReduceMotion();
  const at = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) {
      const wait = (follows ? (reduce ? calm.follow.waitCalmMs : calm.follow.waitMs) : 0) + (reduce ? 0 : order * calm.arrive.step);
      at.value = withDelay(wait, reduce ? withTiming(1, fadeTiming(true)) : withTiming(1, timingConfig(follows ? calm.follow.ms : calm.arrive.ms, false, motionEasing.standard)), ReduceMotion.Never);
    }
    return () => { cancelAnimation(at); at.value = 1; };
  }, [at, follows, order, reduce, still]);
  const from = follows ? calm.opacity.off : calm.arrive.from;
  const come = useAnimatedStyle(() => ({ opacity: from + at.value * (1 - from), transform: [{ translateY: reduce ? 0 : (1 - at.value) * calm.arrive.rise }] }));
  return <Reanimated.View testID={testID} style={[style, come]}>{children}</Reanimated.View>;
}

/**
 * When something above it opens, closes or goes, this moves to its new place from where it was. The page itself is laid out at once,
 * so a tap always lands on what is shown there. With Reduce Motion it is simply in its new place.
 */
export function Settle({ children, style }: { children: ReactNode; style?: object | null }) {
  const reduce = useReduceMotion();
  const place = useRef<View>(null);
  const last = useRef<number | null>(null);
  const off = useSharedValue(0);
  useLayoutEffect(() => {
    const top = (place.current as unknown as { offsetTop?: number } | null)?.offsetTop;
    if (typeof top !== 'number') return;
    const moved = last.current === null ? 0 : last.current - top;
    last.current = top;
    if (!moved || reduce) return;
    off.value += moved;
    off.value = withTiming(0, timingConfig(calm.settleMs, false, motionEasing.standard));
  });
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: off.value }] }));
  return <View ref={place} style={style}><Reanimated.View style={move}>{children}</Reanimated.View></View>;
}

const s = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' },
  ground: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  behind: { ...StyleSheet.absoluteFill },
  glow: { position: 'absolute' },
});
