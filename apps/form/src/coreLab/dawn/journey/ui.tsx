import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon, type IconName } from '../../../features/shared/icons';
import { haptic } from '../../../features/shared/motion';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { webChoice } from '../../../features/shared/webChoice';
import { useStudioFontScale } from '../../typeScale';
import { theme } from '../common';
import { hop, lift, settle, Tap } from './motion';
import { d, light } from './tokens';

export { theme, light, d };

/** True when the person reads at a larger text setting. Rows stack and side-by-side pairs open out. */
export const useLarge = () => useStudioFontScale() > 1.25;
export function useGutter() {
  return useWindowDimensions().width < 360 ? d.gap.pageNarrow : d.gap.page;
}

type Role = keyof typeof d.type;
const display: readonly Role[] = ['title', 'big', 'huge'];

export function Txt({ children, role = 'body', tone = 'ink', color, center, header, style, lines }: {
  children: ReactNode; role?: Role; tone?: 'ink' | 'muted' | 'action' | 'accent' | 'onAction'; color?: string;
  center?: boolean; header?: boolean; style?: StyleProp<TextStyle>; lines?: number;
}) {
  const fontFamily = display.includes(role) ? theme.display : role === 'strong' || role === 'clock' ? theme.bold : theme.body;
  return (
    <Text accessibilityRole={header ? 'header' : undefined} numberOfLines={lines}
      style={[d.type[role], { fontFamily, color: color ?? theme[tone], textAlign: center ? 'center' : undefined, flexShrink: 1 }, style]}>
      {children}
    </Text>
  );
}

type ButtonKind = 'sun' | 'main' | 'soft' | 'plain';
/** `main` is the one green action of a screen, `soft` a second choice beside it, `plain` a text link. `text` may shorten the visible wording. */
export function Button({ label, text, icon, onPress, onPressIn, onPressOut, kind = 'main', disabled, hint, testID, style, wide }: {
  label: string; text?: string; icon?: IconName; onPress(): void; kind?: ButtonKind; disabled?: boolean;
  hint?: string; testID?: string; style?: StyleProp<ViewStyle>; wide?: boolean; onPressIn?(): void; onPressOut?(): void;
}) {
  const color = kind === 'main' ? theme.onAction : kind === 'sun' ? theme.ink : theme.action;
  return (
    <Tap accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled}
      onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} testID={testID} style={[s.button, kind === 'plain' && s.plain, {
        backgroundColor: kind === 'main' ? theme.action : kind === 'sun' ? light.sun : kind === 'soft' ? theme.soft : v3.color.transparent,
      }, wide && s.grow, disabled && s.off, style]}>
      {icon && <View style={s.mark}><Icon name={icon} size={20} color={color} /></View>}
      <Txt role="strong" center color={color}>{text ?? label}</Txt>
    </Tap>
  );
}

export function IconButton({ label, icon, onPress, testID, color = theme.ink, fillColor = theme.soft, disabled, hint, hold }: {
  label: string; icon: IconName; onPress(): void; testID?: string; color?: string; fillColor?: string; disabled?: boolean; hint?: string;
  /** Repeats while the button is held down. */
  hold?: boolean;
}) {
  const holding = useHold(onPress, !!hold && !disabled);
  return (
    <Tap accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled}
      onPress={onPress} {...holding} testID={testID} depth={0.9} style={[s.icon, { backgroundColor: fillColor }, disabled && s.off]}>
      <Icon name={icon} size={23} color={color} />
    </Tap>
  );
}

/** Repeats a press while it is held, for values that are many steps away. */
function useHold(press: () => void, on: boolean) {
  const latest = useRef(press);
  latest.current = press;
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const stop = () => clearInterval(timer.current);
  useEffect(() => { if (!on) stop(); return stop; }, [on]);
  return on ? { delayLongPress: 380, onLongPress: () => { stop(); timer.current = setInterval(() => latest.current(), 110); }, onPressOut: stop } : {};
}

/** A hand-cut paper card. Vary `cut` between neighbours. */
export function Card({ children, cut = 'a', color = theme.card, flat, style, testID }: {
  children: ReactNode; cut?: keyof typeof d.cut; color?: string; flat?: boolean; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  return <View testID={testID} style={[s.card, d.cut[cut], { backgroundColor: color }, !flat && s.lifted, style]}>{children}</View>;
}

/** The top of an inner screen: back, a short title and at most one action. */
export function Head({ title, back, backLabel = 'Back', children }: { title: string; back?(): void; backLabel?: string; children?: ReactNode }) {
  const gutter = useGutter();
  return (
    <View style={[s.head, { paddingHorizontal: gutter }]}>
      {back && <IconButton label={backLabel} icon="chevron-left" onPress={back} />}
      <Txt role="title" header style={s.headTitle}>{title}</Txt>
      {children}
    </View>
  );
}

/** One choice of a few. The chosen one is lit like a low sun. */
export function Segments<T extends string | number>({ label, options, value, onChange, style }: {
  label: string; options: readonly { value: T; label: string; spoken?: string }[]; value: T; onChange(value: T): void; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[s.segments, style]}>
      {options.map(option => {
        const checked = option.value === value;
        return (
          <Tap key={option.value} accessibilityRole="radio" accessibilityLabel={option.spoken ?? option.label} accessibilityState={{ checked }}
            {...webChoice('radio', { checked })} onPress={() => { if (!checked) { haptic('selection'); onChange(option.value); } }}
            style={[s.segment, checked && s.segmentOn]}>
            <Txt role={checked ? 'strong' : 'body'} center tone={checked ? 'ink' : 'muted'}>{option.label}</Txt>
          </Tap>
        );
      })}
    </View>
  );
}

/** Minus, value, plus. Targets stay full size. `format` prints the value and `spoken` names it. */
export function Stepper({ label, value, spoken, onLess, onMore, lessOff, moreOff, onValue, valueHint, noun, hold }: {
  label: string; noun: string; value: string; spoken: string; onLess(): void; onMore(): void; lessOff?: boolean; moreOff?: boolean;
  onValue?(): void; valueHint?: string; hold?: boolean;
}) {
  return (
    <View style={s.stepper}>
      <Txt role="small" tone="muted" center>{label}</Txt>
      <View style={s.stepRow}>
        <IconButton label={`Decrease ${noun}`} icon="minus" onPress={onLess} disabled={lessOff} hold={hold} />
        {onValue ? (
          <Tap accessibilityLabel={spoken} accessibilityHint={valueHint} onPress={onValue} style={s.stepValue}><Txt role="big" center>{value}</Txt></Tap>
        ) : <View accessible accessibilityLabel={spoken} style={s.stepValue}><Txt role="big" center>{value}</Txt></View>}
        <IconButton label={`Increase ${noun}`} icon="plus" onPress={onMore} disabled={moreOff} hold={hold} />
      </View>
    </View>
  );
}

/** In a browser, takes the keyboard into the sheet, keeps it there, closes on Escape and gives focus back at the end. */
function useDialog(close: () => void) {
  const panel = useRef<View>(null);
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const box = panel.current as unknown as HTMLElement | null;
    const before = document.activeElement as HTMLElement | null;
    if (box && !box.contains(before)) box.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (!box) return;
      if (event.key === 'Escape') { event.stopPropagation(); latest.current(); return; }
      if (event.key !== 'Tab') return;
      const stops = [...box.querySelectorAll<HTMLElement>('[tabindex="0"], button, input, a[href]')].filter(item => item.offsetParent !== null);
      const edge = event.shiftKey ? stops[0] : stops.at(-1);
      if (!edge || (document.activeElement !== edge && box.contains(document.activeElement) && document.activeElement !== box)) return;
      event.preventDefault();
      (event.shiftKey ? stops.at(-1) : stops[0])?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, []);
  return panel;
}

/** Comes up from the bottom edge and settles. Actions stay in the footer; only the body scrolls. */
export function Sheet({ title, detail, children, footer, close, testID }: {
  title: string; detail?: string; children: ReactNode; footer?: ReactNode; close(): void; testID?: string;
}) {
  const reduced = useReduceMotion();
  const gutter = useGutter();
  const up = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    up.value = reduced ? 1 : withSpring(1, settle);
    return () => cancelAnimation(up);
  }, [reduced, up]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * 180 }] }));
  const panel = useDialog(close);
  return (
    <View ref={panel} style={[StyleSheet.absoluteFill, s.layer]} testID={testID} accessibilityViewIsModal onAccessibilityEscape={close}
      {...(Platform.OS === 'web' ? { role: 'dialog', 'aria-modal': true, 'aria-label': title, tabIndex: -1 } as const : undefined)}>
      <Pressable accessible={false} importantForAccessibility="no" onPress={close} style={[StyleSheet.absoluteFill, s.scrim]} />
      <Animated.View style={[s.sheet, motion]}>
        <View style={[s.sheetHead, { paddingHorizontal: gutter }]}>
          <View style={s.flex}>
            <Txt role="title" header>{title}</Txt>
            {!!detail && <Txt role="small" tone="muted">{detail}</Txt>}
          </View>
          <IconButton label="Close" icon="x" onPress={close} />
        </View>
        <ScrollView style={s.sheetBody} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.sheetContent, { paddingHorizontal: gutter }]}>{children}</ScrollView>
        {footer && <View style={[s.sheetFoot, { paddingHorizontal: gutter }]}>{footer}</View>}
      </Animated.View>
    </View>
  );
}

/** Soft morning light behind the top of a page. Decorative. */
export function Glow({ height = 260, color = light.butter, x = 0.5 }: { height?: number; color?: string; x?: number }) {
  const id = `glow${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.glow, { height }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={id} cx={`${x * 100}%`} cy="0%" rx="85%" ry="100%">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="1" stopColor={theme.paper} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** A tiny sun: `level` 0 is a ring still to come, 1 is fully up. Used for days, sets and check-ins. */
export function Sun({ size, level, ring = light.unlitEdge, check }: { size: number; level: number; ring?: string; check?: boolean }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(level);
  useEffect(() => { up.value = reduced ? level : withSpring(level, hop); }, [level, reduced, up]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * size }, { scale: 0.8 + up.value * 0.2 }] }));
  return (
    <View style={[s.sun, { width: size, height: size, borderRadius: size / 2, borderColor: level > 0 ? light.goldDeep : ring, borderStyle: level > 0 ? 'solid' : 'dashed' }]}>
      <Animated.View style={[StyleSheet.absoluteFill, motion]}>
        <Svg width="100%" height="100%" viewBox="0 0 24 24">
          <Path d="M0 0H24V24H0Z" fill={light.sun} />
          <Path d="M0 15Q12 18 24 11V24H0Z" fill={light.sunDeep} />
          {check && <Path d="M7 12.5L10.6 16L17 8.8" fill="none" stroke={theme.ink} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />}
        </Svg>
      </Animated.View>
    </View>
  );
}

export { lift };

const s = StyleSheet.create({
  flex: { flex: 1 },
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  off: { opacity: v3.alpha.a50 },
  button: { minHeight: d.touch + d.gap.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: d.gap.sm, paddingHorizontal: d.gap.lg, paddingVertical: d.gap.sm, borderRadius: d.round.xl },
  /** Long or large wording never squeezes the icon beside it. */
  mark: { flexShrink: 0 },
  plain: { minHeight: d.touch, paddingHorizontal: d.gap.sm },
  icon: { width: d.touch, height: d.touch, borderRadius: d.round.lg, alignItems: 'center', justifyContent: 'center' },
  card: { padding: d.gap.lg },
  lifted: { shadowColor: light.shadow, shadowOpacity: d.solid, shadowRadius: d.gap.lg, shadowOffset: { width: 0, height: d.gap.xs } as const, elevation: d.gap.hair },
  head: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, minHeight: d.touch + d.gap.md, paddingTop: d.gap.sm },
  headTitle: { flex: 1 },
  segments: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: theme.soft, borderRadius: d.round.lg, padding: d.gap.xs, gap: d.gap.xs },
  segment: { flexGrow: 1, flexShrink: 1, minHeight: d.touch - d.gap.xs, minWidth: d.touch, alignItems: 'center', justifyContent: 'center', paddingHorizontal: d.gap.sm, borderRadius: d.round.lg },
  segmentOn: { backgroundColor: light.sun },
  stepper: { flexGrow: 1, flexShrink: 1, alignItems: 'center' },
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch' },
  stepValue: { flexGrow: 1, flexShrink: 1, minHeight: d.touch, minWidth: d.touch, alignItems: 'center', justifyContent: 'center' },
  layer: { justifyContent: 'flex-end', zIndex: v3.layer.sheet },
  scrim: { backgroundColor: v3.color.scrim },
  // The panel reaches past the bottom edge, so the settle never shows a gap beneath it.
  sheet: { maxHeight: d.sheet.tallest, backgroundColor: theme.paper, borderTopLeftRadius: d.round.xl, borderTopRightRadius: d.round.xl, paddingTop: d.gap.lg, paddingBottom: d.touch, marginBottom: -d.touch + d.gap.md },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, paddingBottom: d.gap.sm },
  sheetBody: { flexGrow: 0, flexShrink: 1 },
  sheetContent: { gap: d.gap.md, paddingVertical: d.gap.sm },
  sheetFoot: { gap: d.gap.sm, paddingTop: d.gap.sm },
  glow: { position: 'absolute', left: 0, right: 0, top: 0 },
  sun: { overflow: 'hidden', borderWidth: v3.stroke.outline, backgroundColor: light.unlit },
});
