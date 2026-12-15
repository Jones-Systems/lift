// Open Mat primitives: text roles, CMP-A02 PageHeader, CMP-A04 PrimaryAction,
// CMP-A05 PlainAction, CMP-A12 Notice, CMP-A15 PromptChoice and the metadata line.
// Every visual value comes from the generated tokens (./tokens.ts via ./theme).
import { useEffect, useState, type ReactNode, type Ref } from 'react';
import {
  AccessibilityInfo, Pressable, StyleSheet, Text, useWindowDimensions, View,
  type LayoutChangeEvent, type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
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
import { DISPLAY_ROLES, L, maxMultiplier, t, useEssentialOutline, useTextScale, useTypeStyle, type ColorRole, type TypeRole } from './theme';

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
  const scaling = { maxFontSizeMultiplier: maxMultiplier(role), ...(noNativeScaling ? { allowFontScaling: false } : {}) };
  // A heading keeps its longest word whole at enlarged text (see WholeWordHeading); every other text is the plain Text.
  if (DISPLAY_ROLES.includes(role) && typeof rest.children === 'string') {
    return <WholeWordHeading {...scaling} {...rest} text={rest.children} textRef={ref} testID={rest.testID ?? captureId} style={[typeStyle, tones[tone], style]} />;
  }
  return <Text ref={ref} testID={captureId} {...scaling} {...rest} style={[typeStyle, tones[tone], style]} />;
}

/** The smallest a heading shrinks to before its longest word is allowed to break, as a share of its size. */
const WORD_FIT_MIN_SCALE = 0.5;
/** The narrowest line a page heading is set on: the smallest supported phone, 320 pt wide, less its gutters. */
const NARROWEST_LINE = 320 - 2 * L.frame.gutter;
/** A ceiling on one character's advance in a heading face, in ems of its size. Real words run nearer 0.6. */
const CHARACTER_EM_CEILING = 0.9;

/** Whether a word of `text`, set at `size`, could be wider than the narrowest line. A bound from its length, not a measurement. */
const couldOutgrowLine = (text: string, size: number) =>
  Math.max(0, ...text.trim().split(/\s+/).map((word) => word.length)) * size * CHARACTER_EM_CEILING > NARROWEST_LINE;
type WordFit = { key: string; line: number; widest: number };

/**
 * A heading that never breaks a word. At enlarged text sizes a display-role heading can be set so large that one
 * word ("measurement" on a 320 pt phone) is wider than its line, and the word then breaks wherever the line ends. So
 * above standard text a hidden twin sets every word on its own line at the heading's full size, which gives the widest
 * word's width; when that is wider than the heading's line, the heading is drawn at the size at which the word fits.
 * Lines still wrap between words as before; only the type size gives way, and never below half.
 *
 * At standard text this is exactly the Text it always was, and so is a heading of short words at any size: when no
 * word could be wider than the narrowest page line even at a generous width per character, there is nothing to
 * measure. (That bound assumes a full-width heading; one set in a column narrower than a 320 pt phone's content is
 * outside it.) The twin sits in a zero-size clipped box, so it adds no scrollable width, and it is hidden from
 * assistive technology. Within one window width and one heading the measured line only grows: a heading that has
 * shrunk (and, in a content-sized row, reports a narrower box) cannot talk itself smaller.
 */
function WholeWordHeading({ text, textRef, style, onLayout, ...rest }: Omit<TextProps, 'children' | 'style'> & {
  text: string; textRef: ReturnType<typeof useCapture>; style: StyleProp<TextStyle>;
}) {
  // Any enlarged text, not only the Large layouts: a display role reaches its ×1.5 cap well before those begin.
  const { fontScale } = useTextScale();
  const { width } = useWindowDimensions();
  const key = `${width}|${text}`;
  const [measured, setMeasured] = useState<WordFit>({ key, line: 0, widest: 0 });
  const flat = StyleSheet.flatten(style) ?? {};
  // Under a gallery's override the style is already scaled; otherwise the system scales it, up to the role's cap.
  const systemScale = rest.allowFontScaling === false ? 1 : Math.min(fontScale, rest.maxFontSizeMultiplier ?? fontScale);
  if (!(fontScale > 1) || !couldOutgrowLine(text, (flat.fontSize ?? 0) * systemScale)) {
    return <Text ref={textRef} {...rest} onLayout={onLayout} style={style}>{text}</Text>;
  }
  const fit = measured.key === key ? measured : { key, line: 0, widest: 0 };
  const record = (part: 'line' | 'widest', value: number) => setMeasured((previous) => {
    const base = previous.key === key ? previous : { key, line: 0, widest: 0 };
    const next = part === 'line' ? Math.max(base.line, value) : value;
    return base === previous && base[part] === next ? previous : { ...base, [part]: next };
  });
  // Only a word wider than the line gives way: a heading sized by its own words has a line exactly as wide as its
  // widest word, and stays as it is. Layout widths come back rounded while glyphs are not, so a word that does give
  // way is fitted to the line less a small slack.
  const room = fit.line - t.space.s2;
  const scale = fit.line > 0 && fit.widest > fit.line ? Math.max(WORD_FIT_MIN_SCALE, room / fit.widest) : 1;
  const fitted = scale < 1 ? { fontSize: (flat.fontSize ?? 0) * scale, lineHeight: (flat.lineHeight ?? 0) * scale } : null;
  return (
    <>
      <Text ref={textRef} {...rest} style={[style, fitted]}
        onLayout={(event: LayoutChangeEvent) => { record('line', event.nativeEvent.layout.width); onLayout?.(event); }}>{text}</Text>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={s.wordProbe}>
        <Text maxFontSizeMultiplier={rest.maxFontSizeMultiplier} allowFontScaling={rest.allowFontScaling} style={[style, s.wordProbeText]}
          onLayout={(event: LayoutChangeEvent) => record('widest', event.nativeEvent.layout.width)}>{text.trim().split(/\s+/).join('\n')}</Text>
      </View>
    </>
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
    <PressCard ref={ref} testID={captureId} accessibilityRole="button" accessibilityState={{ selected: !!selected }} onPress={onPress}
      style={[s.prompt, outline, forcedPressed && s.promptPressed, selected && s.promptSelected]} pressedStyle={s.promptPressed}>
      <Txt role="bodyStrong">{label}</Txt>
    </PressCard>
  );
}

/* ---------------- tactile press for cards and rows ---------------- */

const AnimatedPressable = Reanimated.createAnimatedComponent(Pressable);

export type PressCardProps = Omit<PressableProps, 'style' | 'children'> & {
  /** `card` sinks to motionScale.card; `row` (full-width list rows) to the shallower motionScale.row. */
  kind?: 'card' | 'row';
  style?: StyleProp<ViewStyle>;
  /** Added while the finger is down (the pressed colour). */
  pressedStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
  ref?: Ref<View>;
};

/**
 * A pressable card or row that gives under the finger: it sinks to its press scale over motionDuration.press and
 * comes back on the `press` spring, so a tap reads as pushing a surface rather than switching a colour. As with
 * PrimaryAction, the scale is in the style only while a press or its release is live: a resting card renders the
 * tree it always has. Reduce Motion: nothing scales (and a press in flight settles at once); `pressedStyle` alone
 * carries the press.
 */
export function PressCard({ kind = 'card', style, pressedStyle, children, onPressIn, onPressOut, disabled, ref, ...rest }: PressCardProps) {
  const reduce = useReduceMotion();
  const squeeze = useSharedValue<number>(1);
  const [down, setDown] = useState(false);
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (!reduce) return;
    cancelAnimation(squeeze);
    squeeze.value = 1;
    setLive(false);
  }, [reduce, squeeze]);
  const animated = useAnimatedStyle(() => (live ? { transform: [{ scale: squeeze.value }] } : {}));
  return (
    <AnimatedPressable ref={ref} {...rest} disabled={disabled}
      onPressIn={(event) => {
        setDown(true);
        if (!reduce) {
          setLive(true);
          squeeze.value = withTiming(motionScale[kind], timingConfig(motionDuration.press, false));
        }
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setDown(false);
        if (!reduce) squeeze.value = withSpring(1, springConfig('press', false), (finished) => { if (finished) runOnJS(setLive)(false); });
        onPressOut?.(event);
      }}
      style={[style, down && !disabled && pressedStyle, animated]}>
      {children}
    </AnimatedPressable>
  );
}

/* ---------------- styles ---------------- */

const ring = L.button.focusOffset + L.button.focusWidth;

const s = StyleSheet.create({
  /** Zero-size and clipped: the twin inside is measured at its natural width but adds no overflow to the page. */
  wordProbe: { position: 'absolute', top: 0, left: 0, width: 0, height: 0, overflow: 'hidden', opacity: t.opacity.hidden, pointerEvents: 'none' },
  wordProbeText: { position: 'absolute', top: 0, left: 0, marginTop: 0 },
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
