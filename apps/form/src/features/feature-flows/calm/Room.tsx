// The page both flows stand on: one full-screen tone with a single soft light. The light is this look's way of moving. It travels to
// the part of the page that matters now, dims when something is uncertain and settles when it is done. It never holds anything up.
import { createContext, useContext, useEffect, useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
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
      <GradientFill stops={[[0, c.top, 1], [1, c.foot, 1]]} />
      <Glow light={light} color={c.glow} opacity={c.glowOpacity} />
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
  const style = useAnimatedStyle(() => ({ opacity: strength.value, transform: [{ translateX: x.value * width - size / 2 }, { translateY: y.value * height - size / 2 }] }));
  return (
    <Reanimated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.glow, { width: size, height: size }, style]}>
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

/**
 * A group of the page coming into the light, once, when it first appears. It can be used from its first frame: only its own opacity
 * and a few points of travel change, and `still` leaves both alone.
 */
export function Arrive({ order = 0, still, children, style, testID }: { order?: number; still?: boolean; children: ReactNode; style?: object | null; testID?: string }) {
  const reduce = useReduceMotion();
  const at = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) at.value = withDelay(reduce ? 0 : order * calm.arrive.step, reduce ? withTiming(1, fadeTiming(true)) : withTiming(1, timingConfig(calm.arrive.ms, false, motionEasing.standard)));
    return () => { cancelAnimation(at); at.value = 1; };
  }, [at, order, reduce, still]);
  const come = useAnimatedStyle(() => ({ opacity: calm.arrive.from + at.value * (1 - calm.arrive.from), transform: [{ translateY: reduce ? 0 : (1 - at.value) * calm.arrive.rise }] }));
  return <Reanimated.View testID={testID} style={[style, come]}>{children}</Reanimated.View>;
}

const s = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' },
  glow: { position: 'absolute' },
});
