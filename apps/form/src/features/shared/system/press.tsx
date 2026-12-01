// Press feedback for the system components, by control frequency (see `press` in ./tokens).
//   Class A, repeated controls (rows, chips, segments, tabs): the surface changes colour only.
//   Class B, commit and navigation controls (buttons, pressable cards): colour and movement. Buttons scale to 0.97.
//   A pressable card either scales to 0.98 or settles (sinks 1 pt and tightens its shadow one step); that is an
//   open owner choice carried by the theme's `cardPress`.
// Press-in is a 90 ms timing and release uses the snappy spring. Under Reduce Motion nothing moves: the colour
// change plays as a short crossfade. Colour is a tint layer faded over the surface (never an animated
// background), so a surface can change its own fill while the tint stays constant.
import { useState, type ReactNode } from 'react';
import {
  Platform, Pressable, StyleSheet, View, type GestureResponderEvent, type NativeSyntheticEvent, type PressableProps, type StyleProp, type ViewStyle,
} from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { fadeTiming, haptic, motionDuration, springConfig, timingConfig, type HapticIntent } from '../motion';
import { useReduceMotion } from '../motionProvider';
import { useFormTheme } from './theme';
import { elevation as elevations, highlight, press, pressOffset, pressScale, ring, tightenElevation, type ElevationStep, type PressKind } from './tokens';

/**
 * Shared values and handlers for one pressable. `scale`, `offset` and `tint` are exposed so tests can read where a
 * press settles; product code uses `animatedScale`, `animatedTint` and the two handlers. `animatedScale` carries
 * the movement whichever way the kind moves (a scale, or a settled card's offset).
 */
export function usePressMotion(kind: PressKind, disabled = false) {
  const reduce = useReduceMotion();
  const { cardPress } = useFormTheme();
  const targetScale = pressScale(kind, reduce, cardPress);
  const targetOffset = pressOffset(kind, reduce, cardPress);
  // The kind decides whether it moves at all, whatever the motion setting: a row never carries a transform.
  const scales = pressScale(kind, false, cardPress) !== 1;
  const settles = pressOffset(kind, false, cardPress) !== 0;
  const scale = useSharedValue(1);
  const offset = useSharedValue(0);
  const tint = useSharedValue(0);

  const onPressIn = () => {
    if (disabled) return;
    tint.value = withTiming(1, fadeTiming(reduce, press.inMs));
    if (scales) scale.value = withTiming(targetScale, timingConfig(press.inMs, reduce));
    if (settles) offset.value = withTiming(targetOffset, timingConfig(press.inMs, reduce));
  };
  const onPressOut = () => {
    tint.value = withTiming(0, fadeTiming(reduce, motionDuration.quick));
    if (scales) scale.value = withSpring(1, springConfig(press.release, reduce));
    if (settles) offset.value = withSpring(0, springConfig(press.release, reduce));
  };

  // Class A has no transform at all, so a row never shimmers when a scroll starts on it.
  const animatedScale = useAnimatedStyle(() => {
    if (settles) return { transform: [{ translateY: offset.value }] };
    return scales ? { transform: [{ scale: scale.value }] } : {};
  });
  const animatedTint = useAnimatedStyle(() => ({ opacity: tint.value }));
  return { scale, offset, tint, animatedScale, animatedTint, onPressIn, onPressOut };
}

/**
 * Whether a focus event came from the keyboard. On the web a click also focuses a control, and a ring after a click
 * is noise, so this asks the browser (`:focus-visible`). Everywhere else focus only arrives from a hardware keyboard
 * or Switch Control, which always want the ring; so does a browser that cannot answer.
 */
function isKeyboardFocus(event: NativeSyntheticEvent<unknown>): boolean {
  if (Platform.OS !== 'web') return true;
  try {
    const target = (event as { target?: { matches?: (selector: string) => boolean } }).target;
    return target?.matches?.(':focus-visible') ?? true;
  } catch {
    return true;
  }
}

const AnimatedPressable = Reanimated.createAnimatedComponent(Pressable);

export type PressSurfaceProps = Omit<PressableProps, 'style' | 'children'> & {
  kind: PressKind;
  /** Colour faded in over the surface while pressed. Use `pressedTint(fill)`: it is always darker than the fill. */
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
  /** The surface's elevation step. A settled card tightens its shadow one step from here while pressed. */
  elevation?: ElevationStep;
  /** Fired once from `onPress`, never from press-in and never when disabled. */
  haptic?: HapticIntent;
  children?: ReactNode;
};

/**
 * One pressable with the system's press feedback, a keyboard-focus ring and an optional haptic. Role defaults
 * to `button`. A disabled surface never animates and never fires. Its tint layer is `${testID}-tint`, and with
 * `hit` the drawn view is `${testID}-surface`.
 */
export function PressSurface({
  kind, tint, radius = 0, style, hit, outerStyle, elevation, haptic: intent, children, disabled, onPress, onPressIn, onPressOut,
  onFocus, onBlur, accessibilityRole = 'button', accessibilityState, testID, ...rest
}: PressSurfaceProps) {
  const off = disabled === true;
  const motion = usePressMotion(kind, off);
  const { cardPress } = useFormTheme();
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);
  const settles = kind === 'card' && cardPress === 'settle';
  const handlePress = (event: GestureResponderEvent) => {
    if (off) return;
    if (intent) haptic(intent);
    onPress?.(event);
  };
  const layer = (
    <Reanimated.View
      pointerEvents="none"
      testID={testID ? `${testID}-tint` : undefined}
      style={[StyleSheet.absoluteFill, { backgroundColor: tint, borderRadius: radius }, motion.animatedTint]}
    />
  );
  const focusRing: ViewStyle | null = focused ? { boxShadow: ring.focus } : null;
  // A settled card's shadow follows the press with JS state; nothing else re-renders on a press.
  const settledShadow: ViewStyle | null = settles && pressed && elevation
    ? { boxShadow: `${highlight.surface}, ${elevations[tightenElevation(elevation)]}` }
    : null;
  return (
    <AnimatedPressable
      {...rest}
      testID={testID}
      accessibilityRole={accessibilityRole}
      accessibilityState={off ? { ...accessibilityState, disabled: true } : accessibilityState}
      disabled={disabled}
      onPress={handlePress}
      onPressIn={(event) => {
        motion.onPressIn();
        if (settles && !off) setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        motion.onPressOut();
        if (settles) setPressed(false);
        onPressOut?.(event);
      }}
      onFocus={(event) => { setFocused(isKeyboardFocus(event)); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
      style={[hit === undefined ? [styles.clip, style, settledShadow, focusRing] : [{ minHeight: hit, justifyContent: 'center' as const }, outerStyle], motion.animatedScale]}
    >
      {hit === undefined ? (
        <>
          {layer}
          {children}
        </>
      ) : (
        <View testID={testID ? `${testID}-surface` : undefined} style={[styles.clip, style, settledShadow, focusRing]}>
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
