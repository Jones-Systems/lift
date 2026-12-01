// Buttons. Primary is the one commit action on a screen: a flat action fill (no gradient, no glow) with an ink
// shadow and a one-pixel lit top edge. Secondary is an outlined alternative, tertiary is a quiet text action,
// and an icon button is a round target. All are class B presses (colour and scale 0.97), 56 pt tall pills at
// Standard and 64 pt at Large; a long label wraps to two lines and the type never shrinks.
import { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../../icons';
import { motionEasing, timingConfig, type HapticIntent } from '../../motion';
import { useReduceMotion } from '../../motionProvider';
import { PressSurface } from '../press';
import { useFormTheme } from '../theme';
import { elevation, highlight, pressedTint, stroke } from '../tokens';
import { SystemText, type TextTone } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary';

export type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  /** Error colours: text for secondary and tertiary, a solid fill for primary (use inside a confirmation). */
  destructive?: boolean;
  icon?: IconName;
  /**
   * Shows a spinner and ignores presses. The width never changes: the spinner takes the icon's place, or with no icon
   * it floats over the label, which keeps its room in the layout but is not drawn under the spinner.
   */
  loading?: boolean;
  disabled?: boolean;
  /** Primary and secondary fill the row by default; tertiary hugs its content. */
  fullWidth?: boolean;
  haptic?: HapticIntent;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
};

/** One turn of the spinner takes 900 ms, or 1800 ms under Reduce Motion (it is the only thing that loops). */
const SPIN_MS = 900;
const SPIN_REDUCED_MS = 1800;

/** `floating` lays the spinner over the middle of the button instead of in the row, for a button with no icon to replace. */
function Spinner({ color, size, floating }: { color: string; size: number; floating: boolean }) {
  const reduce = useReduceMotion();
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.value = 0;
    turn.value = withRepeat(withTiming(360, timingConfig(reduce ? SPIN_REDUCED_MS : SPIN_MS, reduce, motionEasing.linear, true)), -1, false);
  }, [reduce]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return (
    <Reanimated.View testID="system-button-spinner" style={[floating ? styles.floating : null, spin]}>
      <Icon name="loader-circle" size={size} color={color} />
    </Reanimated.View>
  );
}

export function Button({
  label, onPress, variant = 'primary', destructive = false, icon, loading = false, disabled = false, fullWidth,
  haptic, accessibilityLabel, accessibilityHint, testID,
}: ButtonProps) {
  const theme = useFormTheme();
  const { color, density, radius } = theme;
  const inactive = disabled || loading;
  const wide = fullWidth ?? variant !== 'tertiary';

  let fill: string = color.transparent;
  let tint: string = color.selection;
  let tone: TextTone = 'action';
  const surface: ViewStyle = {};

  if (variant === 'primary') {
    fill = destructive ? color.error : color.action;
    tint = destructive ? color.errorPressed : color.actionPressed;
    tone = 'onAction';
    surface.boxShadow = `${highlight.action}, ${elevation.action}`;
  } else if (variant === 'secondary') {
    fill = color.surface;
    tint = color.surfaceTint;
    tone = destructive ? 'error' : 'ink';
    surface.borderWidth = theme.increaseContrast ? stroke.selected : stroke.control;
    surface.borderColor = theme.increaseContrast ? color.ink : color.controlBorder;
  } else {
    tint = destructive ? color.errorSurface : color.selection;
    tone = destructive ? 'error' : 'action';
  }
  if (disabled) {
    fill = color.disabledSurface;
    tone = 'disabledText';
    surface.boxShadow = undefined;
    surface.borderWidth = variant === 'secondary' ? stroke.hairline : 0;
    surface.borderColor = color.line;
    if (variant === 'tertiary') fill = color.transparent;
  }

  const pill = variant !== 'tertiary';
  const style: ViewStyle = {
    ...surface,
    backgroundColor: fill,
    minHeight: pill ? density.pillHeight : density.hitMin,
    borderRadius: radius.capsule,
    paddingHorizontal: pill ? density.gutter + 4 : density.stackGap,
    paddingVertical: density.targetGap / 2,
    alignSelf: wide ? 'stretch' : 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: density.targetGap,
  };

  const inkColor = color[tone];
  return (
    <PressSurface
      kind="button"
      tint={tint}
      radius={radius.capsule}
      style={style}
      haptic={haptic}
      disabled={inactive}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ busy: loading }}
      testID={testID}
    >
      {loading ? <Spinner color={inkColor} size={density.icon} floating={icon === undefined} /> : icon ? <Icon name={icon} size={density.icon} color={inkColor} /> : null}
      <SystemText role="button" tone={tone} style={[styles.label, loading && icon === undefined ? styles.held : null]}>{label}</SystemText>
    </PressSurface>
  );
}

export type IconButtonProps = {
  icon: IconName;
  /** Spoken name: icon buttons have no visible text, so this is required. */
  label: string;
  onPress?: () => void;
  /** `raised` is a white disc with a shadow; `quiet` is a flat selection-coloured disc. */
  look?: 'raised' | 'quiet';
  /** A small dot for something new, drawn in the action colour. The label should say so ("Reminders, 1 new"). */
  dot?: boolean;
  disabled?: boolean;
  haptic?: HapticIntent;
  testID?: string;
};

export function IconButton({ icon, label, onPress, look = 'raised', dot = false, disabled = false, haptic, testID }: IconButtonProps) {
  const { color, density, radius } = useFormTheme();
  const size = density.hitMin;
  const fill = disabled ? color.disabledSurface : look === 'raised' ? color.surface : color.selection;
  const style: ViewStyle = {
    width: size,
    height: size,
    borderRadius: radius.capsule,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: fill,
    boxShadow: look === 'raised' && !disabled ? `${highlight.surface}, ${elevation.e1}` : undefined,
  };
  return (
    <PressSurface kind="button" tint={pressedTint(fill)} radius={radius.capsule} style={style} haptic={haptic} disabled={disabled}
      onPress={onPress} accessibilityLabel={label} testID={testID}>
      <Icon name={icon} size={density.icon} color={disabled ? color.disabledText : color.ink} />
      {dot ? <View style={[styles.dot, { backgroundColor: color.action, borderColor: color.surface }]} /> : null}
    </PressSurface>
  );
}

const styles = StyleSheet.create({
  label: { flexShrink: 1, textAlign: 'center' },
  /** The label of a loading button with no icon: it keeps its width and is not drawn under the floating spinner. */
  held: { opacity: 0 },
  floating: { position: 'absolute', alignSelf: 'center' },
  dot: { position: 'absolute', top: 8, right: 8, width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
});
