// The full-screen color and the light surface on top of it. Everything written on either asks `useGround()` for its
// colors, so one component reads well in both places.
import { createContext, useContext, useEffect, useId, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { d, field, grounds, leaf, type Ground } from './tokens';

const Context = createContext<Ground>(grounds.field);
export const useGround = () => useContext(Context);

export function On({ ground, children }: { ground: Ground['name']; children: ReactNode }) {
  return <Context.Provider value={grounds[ground]}>{children}</Context.Provider>;
}

/** The light surface for reading: lists, charts and forms. With `rise` it is the lower part of a page and reaches its end. */
export function Leaf({ children, rise, style, testID }: { children: ReactNode; rise?: boolean; style?: StyleProp<ViewStyle>; testID?: string }) {
  return <On ground="leaf"><View testID={testID} style={[s.leaf, rise ? s.rise : s.panel, style]}>{children}</View></On>;
}

function Tone({ tone, warmth, from }: { tone: keyof typeof field; warmth: SharedValue<number>; from?: number }) {
  const id = `field${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  const shown = useAnimatedStyle(() => ({ opacity: from === undefined ? 1 : Math.min(1, Math.max(0, (warmth.value - from) * 2)) }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, shown]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1="0.15" y1="0" x2="0.5" y2="1">
            <Stop offset="0" stopColor={field[tone].light} />
            <Stop offset="0.55" stopColor={field[tone].mid} />
            <Stop offset="1" stopColor={field[tone].clear} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** One full-screen color behind the whole app. `level` is how much of today's training is done: 0 is cool, 1 is warm. */
export function Field({ level }: { level: number }) {
  const reduced = useReduceMotion();
  const warmth = useSharedValue(level);
  useEffect(() => {
    warmth.value = reduced ? level : withTiming(level, { duration: 1400, easing: Easing.inOut(Easing.cubic) });
    return () => cancelAnimation(warmth);
  }, [level, reduced, warmth]);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Tone tone="cool" warmth={warmth} />
      <Tone tone="half" warmth={warmth} from={0} />
      <Tone tone="warm" warmth={warmth} from={0.5} />
    </View>
  );
}

/** A piece of the full-screen color inside a light page, for the person in good light. */
export function Pane({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <On ground="field"><View style={[s.pane, style]}>{children}</View></On>;
}

const s = StyleSheet.create({
  pane: { backgroundColor: field.cool.mid, borderRadius: d.round.xl, overflow: 'hidden' },
  leaf: { backgroundColor: leaf.back },
  panel: { borderRadius: d.round.xl },
  rise: { flexGrow: 1, borderTopLeftRadius: d.round.xl, borderTopRightRadius: d.round.xl, paddingTop: d.gap.xl, paddingBottom: d.gap.xxl },
});
