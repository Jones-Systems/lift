// Control environment: the direction skin, large-text layout, Reduce Motion and Experience mode, plus the two
// primitives every control is built from (CText and ControlButton). A direction mounts ControlSkinProvider once
// at its root; outside a provider the controls use Open Mat and the system settings.
import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions,
  type PressableStateCallbackType, type StyleProp, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Icon, type IconName } from '../icons';
import { motionDistance, motionDuration, springConfig, timingConfig } from '../motion';
import { useReduceMotion } from '../motionProvider';
import { usePreviewEnvironment, usePreviewTextScale, type ExperienceMode } from '../previewEnvironment';
import { t } from '../tokens';
import {
  controlLayout as L, controlType, displayCap, displayCapRoles, focusStroke, iconPoints, openMatSkin, space, tabularRoles,
  type ControlSkin, type ControlTypeRole,
} from './tokens';

type ProviderValue = { skin: ControlSkin; large?: boolean; reduceMotion?: boolean; experience?: ExperienceMode };
const SkinContext = createContext<ProviderValue | null>(null);

/** Mount once per direction root. `large`, `reduceMotion` and `experience` override the system and gallery values. */
export function ControlSkinProvider({ skin, large, reduceMotion, experience, children }: ProviderValue & { children: ReactNode }) {
  const value = useMemo(() => ({ skin, large, reduceMotion, experience }), [skin, large, reduceMotion, experience]);
  return <SkinContext.Provider value={value}>{children}</SkinContext.Provider>;
}

export type ControlEnv = Readonly<{
  skin: ControlSkin;
  /** Large-text layout: rows stack, paired actions stack, wheel shows fewer rows. */
  large: boolean;
  /** Explicit text multiplier forced by the gallery (Large AX2), or null when the OS scales text. */
  textScale: number | null;
  reduceMotion: boolean;
  advanced: boolean;
}>;

export function useControls(): ControlEnv {
  const ctx = useContext(SkinContext);
  const preview = usePreviewEnvironment();
  const textScale = usePreviewTextScale();
  const { fontScale } = useWindowDimensions();
  const systemReduce = useReduceMotion();
  const large = ctx?.large ?? (textScale !== null || fontScale >= t.accessibility.largeTextScale);
  const reduceMotion = (ctx?.reduceMotion ?? systemReduce) || preview?.motion === 'reduced';
  const advanced = (ctx?.experience ?? preview?.experience) === 'advanced';
  return { skin: ctx?.skin ?? openMatSkin, large: large || textScale !== null, textScale, reduceMotion, advanced };
}

export type Tone = 'ink' | 'secondary' | 'action' | 'success' | 'warning' | 'error' | 'onAction';

/** Effective multiplier for a role when the gallery forces a text size. */
export function roleScale(role: ControlTypeRole, textScale: number | null): number {
  if (textScale === null) return 1;
  return displayCapRoles.includes(role) ? Math.min(textScale, displayCap) : textScale;
}

export type CTextProps = Omit<TextProps, 'role'> & { role?: ControlTypeRole; tone?: Tone; align?: TextStyle['textAlign'] };

/** One Text per control role: the skin's family, tabular figures where digits change, and AX2-safe scaling. */
export function CText({ role = 'body', tone = 'ink', align, style, ...rest }: CTextProps) {
  const { skin, textScale } = useControls();
  const spec = controlType[role];
  const scale = roleScale(role, textScale);
  const textStyle: TextStyle = {
    fontFamily: skin.font[spec.face],
    fontSize: spec.fontSize * scale,
    lineHeight: spec.lineHeight * scale,
    letterSpacing: spec.letterSpacing,
    color: skin.color[tone],
    textAlign: align,
    fontVariant: tabularRoles.includes(role) ? ['tabular-nums'] : undefined,
  };
  return (
    <Text allowFontScaling={textScale === null} maxFontSizeMultiplier={displayCapRoles.includes(role) ? displayCap : undefined}
      {...rest} style={[textStyle, style]} />
  );
}

export type ButtonKind = 'primary' | 'secondary' | 'quiet' | 'danger';

export type ControlButtonProps = {
  label: string;
  onPress?: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  /** Places the icon after the label (for "Next" style actions). */
  trailingIcon?: boolean;
  disabled?: boolean;
  /** Why the action is unavailable; read with the label and shown under compact buttons on request. */
  disabledReason?: string;
  busy?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Fills its row cell (paired actions). */
  fill?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** The trailing arrow leans forward once when a blocked action becomes available: the button saying "ready". */
function WakingArrow({ ready, children }: { ready: boolean; children: ReactNode }) {
  const { reduceMotion } = useControls();
  const x = useSharedValue(0);
  const was = useRef(ready);
  useEffect(() => {
    const woke = ready && !was.current;
    was.current = ready;
    if (!woke || reduceMotion) return;
    x.value = withSequence(withTiming(motionDistance.nudge, timingConfig(motionDuration.quick, false)), withSpring(0, springConfig('bouncy', false)));
  }, [ready, reduceMotion, x]);
  const animated = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return <Reanimated.View style={animated}>{children}</Reanimated.View>;
}

/** Skin-aware button. Pressed is an instant colour change (no scale), focus shows a 2 pt ring on web and keyboards. */
export function ControlButton({
  label, onPress, kind = 'primary', icon, trailingIcon, disabled, disabledReason, busy, testID, accessibilityLabel,
  accessibilityHint, fill, compact, style,
}: ControlButtonProps) {
  const { skin } = useControls();
  const inactive = !!disabled || !!busy;
  const palette = buttonPalette(skin, kind, inactive);
  const content = (
    <>
      {busy ? <ActivityIndicator color={palette.fg} size="small" /> : null}
      {!busy && icon && !trailingIcon ? <Icon name={icon} size={iconPoints.inline + space.s2} color={palette.fg} /> : null}
      <CText role="button" style={[s.buttonLabel, { color: palette.fg }]} numberOfLines={2}>{label}</CText>
      {!busy && icon && trailingIcon ? <WakingArrow ready={!inactive}><Icon name={icon} size={iconPoints.inline + space.s2} color={palette.fg} /></WakingArrow> : null}
    </>
  );
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (disabled && disabledReason ? `${label}. ${disabledReason}` : label)}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: !!busy }}
      disabled={inactive}
      onPress={onPress}
      style={(state) => {
        const focused = (state as PressableStateCallbackType & { focused?: boolean }).focused;
        return [
          s.button,
          compact && s.buttonCompact,
          fill && s.fill,
          { borderRadius: skin.radius.control, backgroundColor: state.pressed && !inactive ? palette.pressed : palette.bg, borderColor: palette.border },
          focused && { borderColor: skin.color.focus, borderWidth: focusStroke },
          style,
        ];
      }}
    >
      <View style={s.buttonRow}>{content}</View>
    </Pressable>
  );
}

function buttonPalette(skin: ControlSkin, kind: ButtonKind, inactive: boolean) {
  const c = skin.color;
  if (inactive) {
    return kind === 'quiet'
      ? { bg: c.transparent, pressed: c.transparent, border: c.transparent, fg: c.secondary }
      : { bg: c.sunken, pressed: c.sunken, border: c.line, fg: c.secondary };
  }
  switch (kind) {
    case 'secondary': return { bg: c.surface, pressed: c.selection, border: c.controlBorder, fg: c.ink };
    case 'quiet': return { bg: c.transparent, pressed: c.selection, border: c.transparent, fg: c.action };
    case 'danger': return { bg: c.surface, pressed: c.errorSurface, border: c.error, fg: c.error };
    default: return { bg: c.action, pressed: c.actionPressed, border: c.action, fg: c.onAction };
  }
}

/** 44 pt icon-only button; the label is spoken, never shown. */
export function IconButton({ icon, label, onPress, testID, tone = 'ink' }: { icon: IconName; label: string; onPress: () => void; testID?: string; tone?: Tone }) {
  const { skin } = useControls();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={space.s4}
      style={({ pressed }) => [s.iconButton, { borderRadius: skin.radius.small, backgroundColor: pressed ? skin.color.selection : skin.color.transparent }]}>
      <Icon name={icon} size="nav" color={skin.color[tone]} />
    </Pressable>
  );
}

/** Section label used above groups of controls. */
export function Overline({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <CText role="overline" tone="secondary" accessibilityRole="header" style={[s.overline, style]}>{children}</CText>;
}

const s = StyleSheet.create({
  button: {
    minHeight: L.paired.minHeight,
    paddingHorizontal: L.paired.paddingX,
    paddingVertical: space.s8,
    borderWidth: L.stroke.control,
    justifyContent: 'center',
  },
  buttonCompact: { minHeight: L.target, paddingHorizontal: space.s12, paddingVertical: space.s4 },
  buttonRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8 },
  buttonLabel: { textAlign: 'center', flexShrink: 1 },
  fill: { flex: 1, flexBasis: 0 },
  overline: { textTransform: 'uppercase' },
  iconButton: { width: L.target, height: L.target, alignItems: 'center', justifyContent: 'center' },
});
