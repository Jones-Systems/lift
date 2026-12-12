// Open Mat primitives: text roles, CMP-A02 PageHeader, CMP-A04 PrimaryAction,
// CMP-A05 PlainAction, CMP-A12 Notice, CMP-A15 PromptChoice and the metadata line.
// Every visual value comes from the generated tokens (./tokens.ts via ./theme).
import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, {
  cancelAnimation, interpolateColor, runOnJS, useAnimatedStyle, useSharedValue, withRepeat, withSpring, withTiming,
} from 'react-native-reanimated';
import { SurfaceWash } from '../../features/shared/light';
import { motionDuration, motionEasing, motionScale, springConfig, timingConfig } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { actionText, controlState, light, variantTheme, type ActionColors } from '../../features/shared/tokens';
import { Icon } from './art';
import type { IconName } from './assets/generatedicons';
import { useCapture } from './capture';
import { L, maxMultiplier, t, useEssentialOutline, useTextScale, useTypeStyle, type ColorRole, type TypeRole } from './theme';

/* ---------------- text ---------------- */

export type TxtProps = Omit<TextProps, 'role'> & { role?: TypeRole; tone?: ColorRole; captureId?: string };

/**
 * One Text per type token: exact family alias, absolute line height, tracking; scales with Dynamic Type.
 * Under a gallery's `TextScaleOverride` the size is scaled here instead and native scaling is off; with no
 * override the props are exactly what they always were.
 */
export function Txt({ role = 'body', tone = 'ink', captureId, style, ...rest }: TxtProps) {
  const ref = useCapture(captureId);
  const { style: typeStyle, noNativeScaling } = useTypeStyle(role);
  return (
    <Text ref={ref} testID={captureId} maxFontSizeMultiplier={maxMultiplier(role)} {...(noNativeScaling ? { allowFontScaling: false } : {})} {...rest}
      style={[typeStyle, tones[tone], style]} />
  );
}

const tones = StyleSheet.create(
  Object.fromEntries((Object.keys(t.color) as (keyof typeof t.color)[])
    .filter((key) => typeof t.color[key] === 'string')
    .map((key) => [key, { color: key === 'action' ? actionText : t.color[key] as string }])) as Record<ColorRole, TextStyle>,
);

/* ---------------- spacing helpers (token margins only) ---------------- */

type SpaceKey = keyof typeof t.space;
const marginTops = StyleSheet.create(
  Object.fromEntries((Object.keys(t.space) as SpaceKey[]).map((key) => [key, { marginTop: t.space[key] }])) as Record<SpaceKey, ViewStyle>,
);
/** marginTop from the space scale, e.g. mt('s20'). */
export const mt = (key: SpaceKey) => marginTops[key];

export function Gutter({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.gutter, style]}>{children}</View>;
}

/* ---------------- CMP-A02 PageHeader ---------------- */

/** Nav row (44 high, 8 below the safe area via the page padding) with an optional trailing element. */
export function NavRow({ title, titleRole = 'bodyStrong', trailing }: { title: string; titleRole?: TypeRole; trailing?: ReactNode }) {
  const { large } = useTextScale();
  return (
    <View style={[s.nav, large && s.navLarge]}>
      <Txt role={titleRole}>{title}</Txt>
      {trailing ?? null}
    </View>
  );
}

/** Page title (pageTitle or display role) 16 below the nav; the screen's accessibility header. */
export function PageTitle({ text, captureId, role = 'pageTitle', style }: { text: string; captureId?: string; role?: TypeRole; style?: StyleProp<TextStyle> }) {
  return <Txt role={role} accessibilityRole="header" captureId={captureId} style={[s.pageTitle, style]}>{text}</Txt>;
}

/* ---------------- CMP-A04 PrimaryAction ---------------- */

export type PrimaryProps = {
  label: string;
  captureId?: string;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
  /** Showcase-only forced states; never used on product routes. */
  forced?: 'pressed' | 'focused';
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  colors?: ActionColors;
};

/**
 * Filled action-green button, min 56, radius 28. The pressed colour is instant and returns over motion.press; the
 * button also presses in to motionScale.button (no scale under Reduce Motion) and its glow tightens to the theme's
 * pressed glow. Loading shows a turning spinner (still under Reduce Motion) and blocks presses.
 */
export function PrimaryAction({ label, captureId, onPress, disabled, loading, icon, forced, accessibilityLabel, style, colors }: PrimaryProps) {
  const ref = useCapture(captureId);
  const reduce = useReduceMotion();
  const pressed = useSharedValue<number>(forced === 'pressed' ? 1 : 0);
  const squeeze = useSharedValue<number>(forced === 'pressed' && !reduce ? motionScale.button : 1);
  const [held, setHeld] = useState(forced === 'pressed');
  // The scale is only part of the style while a press (or its release spring) is live, so a resting button renders
  // exactly the tree it always has; the release spring hands the scale back once it has settled on 1.
  const [scaling, setScaling] = useState(forced === 'pressed' && !reduce);
  const [focused, setFocused] = useState(forced === 'focused');
  const inactive = !!disabled || !!loading;
  const outline = useEssentialOutline();
  const base = colors?.fill ?? t.color.action;
  const down = colors?.pressed ?? t.color.actionPressed;
  const border = colors?.border ?? variantTheme?.color.actionBorder;
  const fill = useAnimatedStyle(() => {
    if (inactive) return {};
    const color = interpolateColor(pressed.value, [0, 1], [base, down]);
    const colours = { backgroundColor: color, borderColor: border ?? color };
    return scaling ? { ...colours, transform: [{ scale: squeeze.value }] } : colours;
  });
  const wash = useAnimatedStyle(() => ({ opacity: 1 - pressed.value }));
  const fg = inactive ? t.color.secondary : colors?.ink ?? t.color.onAction;
  const pressIn = () => {
    if (forced) return;
    pressed.value = 1;
    if (!reduce) {
      setScaling(true);
      squeeze.value = withTiming(motionScale.button, timingConfig(motionDuration.press, reduce));
    }
    setHeld(true);
  };
  const pressOut = () => {
    if (forced) return;
    pressed.value = withTiming(0, { duration: t.motion.press });
    squeeze.value = withSpring(1, springConfig('instant', reduce), (finished) => { if (finished) runOnJS(setScaling)(false); });
    setHeld(false);
  };
  return (
    <Pressable
      ref={ref}
      testID={captureId}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: inactive, busy: !!loading }}
      disabled={inactive}
      onPress={inactive ? undefined : onPress}
      onPressIn={pressIn}
      onPressOut={pressOut}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(forced === 'focused')}
      style={[s.primaryHost, style]}
    >
      <Reanimated.View style={[s.primary, inactive ? s.primaryDisabled : !!variantTheme && (held ? s.variantActionPressed : s.variantAction),
        inactive && outline, fill]}>
        {variantTheme && !inactive && !colors ? (
          <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, wash]}>
            <SurfaceWash gradient={light.gradient.action} radius={Math.max(0, t.radius.button - variantTheme.native.buttonBorderWidth)} />
          </Reanimated.View>
        ) : null}
        {loading ? <Spinner color={fg} /> : icon ? <Icon name={icon} size={L.icon.standard} color={fg} /> : null}
        <Txt role="button" style={[s.primaryLabel, { color: fg }]}>{label}</Txt>
      </Reanimated.View>
      {focused ? <View pointerEvents="none" style={s.focusRing} /> : null}
    </Pressable>
  );
}

/** The loading glyph, turning at the shared busy pace; it holds still under Reduce Motion. Decorative: the button reports busy. */
function Spinner({ color }: { color: string }) {
  const reduce = useReduceMotion();
  const turn = useSharedValue(0);
  useEffect(() => {
    if (reduce) {
      cancelAnimation(turn);
      turn.value = 0;
      return undefined;
    }
    turn.value = withRepeat(withTiming(360, timingConfig(controlState.spinMs, false, motionEasing.linear)), -1, false);
    return () => cancelAnimation(turn);
  }, [reduce, turn]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  return (
    <Reanimated.View style={spin} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Icon name="loader-circle" size={L.icon.standard} color={color} />
    </Reanimated.View>
  );
}

/* ---------------- CMP-A05 PlainAction ---------------- */

export type PlainProps = {
  label: string;
  captureId?: string;
  onPress?: () => void;
  /** Trailing chevron (default chevron-right); null for none. */
  chevron?: IconName | null;
  lead?: IconName;
  placement?: 'leading' | 'trailing' | 'centered';
  tone?: 'action' | 'ink';
  disabled?: boolean;
  expanded?: boolean;
  forcedPressed?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  onDark?: string;
};

/** Action-green text action, min 44, optional 16 pt chevron; pressed fills selection. */
export function PlainAction({ label, captureId, onPress, chevron = 'chevron-right', lead, placement = 'leading', tone = 'action', disabled, expanded, forcedPressed, accessibilityLabel, style, onDark }: PlainProps) {
  const ref = useCapture(captureId);
  const color = onDark ?? (disabled ? t.color.secondary : tone === 'ink' ? t.color.ink : actionText);
  return (
    <Pressable
      ref={ref}
      testID={captureId}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled, expanded }}
      disabled={disabled}
      onPress={disabled ? undefined : onPress}
      style={({ pressed }) => [
        s.plain,
        placement === 'trailing' && s.plainTrailing,
        placement === 'centered' && s.plainCentered,
        (pressed || forcedPressed) && !disabled && (onDark ? s.plainPressedOnDark : s.plainPressed),
        style,
      ]}
    >
      {lead ? <Icon name={lead} size={L.icon.inline} color={color} /> : null}
      <Txt role="bodyStrong" style={{ color }}>{label}</Txt>
      {chevron ? <Icon name={chevron} size={L.icon.inline} color={color} /> : null}
    </Pressable>
  );
}

/* ---------------- metadata line ---------------- */

/** Spaced metadata items (16 column gap); stacks at large text. */
export function MetaLine({ items, captureId, style, color }: { items: readonly string[]; captureId?: string; style?: StyleProp<ViewStyle>; color?: string }) {
  const { large } = useTextScale();
  const ref = useCapture(captureId);
  return (
    <View ref={ref} testID={captureId} style={[s.meta, large && s.metaLarge, style]}>
      {items.map((item) => <Txt key={item} role="meta" tone="secondary" style={color ? { color } : undefined}>{item}</Txt>)}
    </View>
  );
}

/* ---------------- CMP-A12 Notice ---------------- */

export type NoticeKind = 'success' | 'warning' | 'error' | 'info';
const NOTICE: Record<NoticeKind, { icon: IconName; bg: string; fg: string }> = {
  success: { icon: 'circle-check', bg: t.color.successSurface, fg: t.color.success },
  warning: { icon: 'triangle-alert', bg: t.color.warningSurface, fg: t.color.warning },
  error: { icon: 'circle-alert', bg: t.color.errorSurface, fg: t.color.error },
  info: { icon: 'info', bg: t.color.selection, fg: t.color.ink },
};

export type NoticeAction = { label: string; captureId?: string; onPress?: () => void; icon?: IconName };

/** Icon + words carry the meaning; an action-bearing notice never auto-dismisses. Announced once. */
export function Notice({ kind, text, action, captureId = 'a-notice', announce = false, style }: {
  kind: NoticeKind; text: string; action?: NoticeAction | null; captureId?: string | null; announce?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const spec = NOTICE[kind];
  const id = captureId ?? undefined;
  const ref = useCapture(id);
  useEffect(() => {
    if (announce) AccessibilityInfo.announceForAccessibility(text);
  }, [announce, text]);
  return (
    <View ref={ref} testID={id} accessibilityLiveRegion="polite" style={[s.notice, { backgroundColor: spec.bg }, style]}>
      <View style={s.noticeIcon}><Icon name={spec.icon} size={L.icon.notice} color={spec.fg} /></View>
      <View style={s.noticeBody}>
        <Txt role="body" style={{ color: spec.fg }}>{text}</Txt>
        {action ? (
          <PlainAction label={action.label} captureId={action.captureId} onPress={action.onPress} lead={action.icon ?? 'undo-2'}
            chevron={null} tone="ink" style={s.noticeAction} />
        ) : null}
      </View>
    </View>
  );
}

/* ---------------- CMP-A15 PromptChoice ---------------- */

export function PromptChoice({ label, captureId, onPress, selected, forcedPressed }: {
  label: string; captureId?: string; onPress?: () => void; selected?: boolean; forcedPressed?: boolean;
}) {
  const ref = useCapture(captureId);
  const outline = useEssentialOutline();
  return (
    <Pressable ref={ref} testID={captureId} accessibilityRole="button" accessibilityState={{ selected: !!selected }} onPress={onPress}
      style={({ pressed }) => [s.prompt, outline, (pressed || forcedPressed) && s.promptPressed, selected && s.promptSelected]}>
      <Txt role="bodyStrong">{label}</Txt>
    </Pressable>
  );
}

/* ---------------- styles ---------------- */

const ring = L.button.focusOffset + L.button.focusWidth;

const s = StyleSheet.create({
  gutter: { paddingHorizontal: L.frame.gutter },
  nav: {
    minHeight: L.frame.navHeight, paddingHorizontal: L.frame.gutter, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', gap: t.space.s12, flexWrap: 'wrap',
  },
  navLarge: { paddingVertical: t.space.s4 },
  pageTitle: { marginTop: L.header.titleGap },
  primaryHost: { alignSelf: 'stretch' },
  primary: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: L.button.iconGap,
    minHeight: L.button.minHeight, paddingVertical: L.button.paddingY, paddingHorizontal: L.button.paddingX,
    borderRadius: t.radius.button, borderCurve: 'continuous', borderWidth: variantTheme?.native.buttonBorderWidth ?? t.stroke.control,
    backgroundColor: t.color.action, borderColor: t.color.action,
  },
  variantAction: variantTheme ? { boxShadow: light.glow.action } : {},
  variantActionPressed: variantTheme ? { boxShadow: light.glow.actionPressed } : {},
  primaryDisabled: { backgroundColor: t.color.disabledSurface, borderColor: t.color.controlBorder },
  primaryLabel: { textAlign: 'center', flexShrink: 1 },
  focusRing: {
    position: 'absolute', top: -ring, right: -ring, bottom: -ring, left: -ring,
    borderWidth: L.button.focusWidth, borderColor: light.color.focus, borderRadius: t.radius.button + ring, borderCurve: 'continuous',
  },
  plain: {
    flexDirection: 'row', alignItems: 'center', gap: L.plainAction.iconGap, minHeight: L.plainAction.minHeight,
    paddingTop: L.plainAction.paddingY, paddingBottom: L.plainAction.paddingY, paddingRight: L.plainAction.paddingX,
    paddingLeft: t.space.s0, alignSelf: 'flex-start', borderRadius: t.radius.small, borderCurve: 'continuous',
  },
  plainTrailing: { alignSelf: 'auto', paddingLeft: L.plainAction.paddingX, paddingRight: t.space.s0 },
  plainCentered: { alignSelf: 'center', paddingLeft: L.plainAction.paddingX },
  plainPressed: { backgroundColor: t.color.selection },
  plainPressedOnDark: { transform: [{ scale: 0.98 }] },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space.s16 },
  metaLarge: { flexDirection: 'column' },
  notice: {
    borderRadius: t.radius.notice, borderCurve: 'continuous', padding: L.notice.padding,
    flexDirection: 'row', gap: L.notice.iconGap, alignItems: 'flex-start',
  },
  noticeIcon: { marginTop: t.space.s2 },
  noticeBody: { flex: 1, gap: L.notice.textGap },
  noticeAction: { minHeight: L.notice.actionMinHeight },
  prompt: {
    minHeight: L.prompt.minHeight, borderRadius: t.radius.message, borderCurve: 'continuous', borderWidth: t.stroke.control,
    borderColor: t.color.controlBorder, paddingVertical: L.prompt.paddingY, paddingHorizontal: L.prompt.paddingX,
    justifyContent: 'center', alignSelf: 'flex-start',
  },
  promptPressed: { backgroundColor: t.color.selection },
  promptSelected: {
    borderWidth: t.stroke.selection, borderColor: t.color.ink, backgroundColor: t.color.selection,
    paddingVertical: t.space.s12, paddingHorizontal: t.space.s16,
  },
});
