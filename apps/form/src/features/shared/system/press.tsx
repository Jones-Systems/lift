// Press feedback for the system components, by control frequency (see `press` in ./tokens).
//   Class A, repeated controls (rows, chips, segments, tabs): the surface changes colour only.
//   Class B, commit and navigation controls (buttons, pressable cards): colour and scale (0.97 / 0.98).
// Press-in is a 90 ms timing and release uses the snappy spring. Under Reduce Motion nothing scales: the colour
// change plays as a short crossfade. Colour is a tint layer faded over the surface (never an animated
// background), so a surface can change its own fill while the tint stays constant.
import { useState, type ReactNode } from 'react';
import {
  Pressable, StyleSheet, View, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle,
} from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { fadeTiming, haptic, motionDuration, springConfig, timingConfig, type HapticIntent } from '../motion';
import { useReduceMotion } from '../motionProvider';
import { press, pressScale, ring, type PressKind } from './tokens';

/**
 * Shared values and handlers for one pressable. `scale` and `tint` are exposed so tests can read where a press
 * settles; product code uses `animatedScale`, `animatedTint` and the two handlers.
 */
export function usePressMotion(kind: PressKind, disabled = false) {
  const reduce = useReduceMotion();
  const target = pressScale(kind, reduce);
  const scales = press.scale[kind] !== 1;
  const scale = useSharedValue(1);
  const tint = useSharedValue(0);

  const onPressIn = () => {
    if (disabled) return;
    tint.value = withTiming(1, fadeTiming(reduce, press.inMs));
    if (scales) scale.value = withTiming(target, timingConfig(press.inMs, reduce));
  };
  const onPressOut = () => {
    tint.value = withTiming(0, fadeTiming(reduce, motionDuration.quick));
    if (scales) scale.value = withSpring(1, springConfig(press.release, reduce));
  };

  // Class A has no transform at all, so a row never shimmers when a scroll starts on it.
  const animatedScale = useAnimatedStyle(() => (scales ? { transform: [{ scale: scale.value }] } : {}));
  const animatedTint = useAnimatedStyle(() => ({ opacity: tint.value }));
  return { scale, tint, animatedScale, animatedTint, onPressIn, onPressOut };
}

const AnimatedPressable = Reanimated.createAnimatedComponent(Pressable);

export type PressSurfaceProps = Omit<PressableProps, 'style' | 'children'> & {
  kind: PressKind;
  /** Colour faded in over the surface while pressed. */
  tint: string;
  /** Corner radius of the tint layer; it must match the surface. */
  radius?: number;
  /** Surface style: fill, border, size, shadow. */
  style?: StyleProp<ViewStyle>;
  /**
   * Touch area height when the drawn surface is smaller (a 32 pt chip has a 44 pt target). The Pressable
   * takes this minimum height and the drawn surface sits centred inside it.
   */
  hit?: number;
  /** Layout of the Pressable itself when `hit` is set (alignment, margins); the drawn surface uses `style`. */
  outerStyle?: StyleProp<ViewStyle>;
  /** Fired once from `onPress`, never from press-in and never when disabled. */
  haptic?: HapticIntent;
  children?: ReactNode;
};

/**
 * One pressable with the system's press feedback, a keyboard-focus ring and an optional haptic. Role defaults
 * to `button`. A disabled surface never animates and never fires.
 */
export function PressSurface({
  kind, tint, radius = 0, style, hit, outerStyle, haptic: intent, children, disabled, onPress, onPressIn, onPressOut,
  onFocus, onBlur, accessibilityRole = 'button', accessibilityState, ...rest
}: PressSurfaceProps) {
  const off = disabled === true;
  const motion = usePressMotion(kind, off);
  const [focused, setFocused] = useState(false);
  const handlePress = (event: GestureResponderEvent) => {
    if (off) return;
    if (intent) haptic(intent);
    onPress?.(event);
  };
  const layer = (
    <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: tint, borderRadius: radius }, motion.animatedTint]} />
  );
  const focusRing: ViewStyle | null = focused ? { boxShadow: ring.focus } : null;
  return (
    <AnimatedPressable
      {...rest}
      accessibilityRole={accessibilityRole}
      accessibilityState={off ? { ...accessibilityState, disabled: true } : accessibilityState}
      disabled={disabled}
      onPress={handlePress}
      onPressIn={(event) => { motion.onPressIn(); onPressIn?.(event); }}
      onPressOut={(event) => { motion.onPressOut(); onPressOut?.(event); }}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
      style={[hit === undefined ? [styles.clip, style, focusRing] : [{ minHeight: hit, justifyContent: 'center' as const }, outerStyle], motion.animatedScale]}
    >
      {hit === undefined ? (
        <>
          {layer}
          {children}
        </>
      ) : (
        <View style={[styles.clip, style, focusRing]}>
          {layer}
          {children}
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
});
