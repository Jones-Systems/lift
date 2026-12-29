import { useEffect, useRef, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon, type IconName } from '../../../features/shared/icons';
import { haptic } from '../../../features/shared/motion';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { webChoice } from '../../../features/shared/webChoice';
import { useStudioFontScale } from '../../typeScale';
import { theme } from '../common';
import { Deep, Field, Leaf, On, useGround } from './ground';
import { hop, lift, settle, Tap } from './motion';
import { d, face, leaf, light, shade } from './tokens';

export { theme, light, d, Deep, Field, Leaf, On, useGround };

/** True when the person reads at a larger text setting. Rows stack and side-by-side pairs open out. */
export const useLarge = () => useStudioFontScale() > 1.25;
export function useGutter() {
  return useWindowDimensions().width < 360 ? d.gap.pageNarrow : d.gap.page;
}

type Role = keyof typeof d.type;
const strong: readonly Role[] = ['strong', 'title', 'big'];
const medium: readonly Role[] = ['huge', 'clock'];

/** Words in this design's one typeface. The color follows the ground they stand on. */
export function Txt({ children, role = 'body', tone = 'ink', color, center, header, style, lines, figures }: {
  children: ReactNode; role?: Role; tone?: 'ink' | 'muted' | 'action' | 'accent' | 'onAction'; color?: string;
  center?: boolean; header?: boolean; style?: StyleProp<TextStyle>; lines?: number; /** Digits of one width, for numbers that change in place. */ figures?: boolean;
}) {
  const ground = useGround();
  const fontFamily = strong.includes(role) ? face.strong : medium.includes(role) ? face.medium : face.regular;
  const even = figures || role === 'clock';
  // Digits keep one width so a running time stands still, but the colon between them stays narrow.
  const [before, after] = even && typeof children === 'string' ? children.split(':') : [];
  return (
    <Text accessibilityRole={header ? 'header' : undefined} numberOfLines={lines}
      style={[d.type[role], { fontFamily, color: color ?? ground[tone], textAlign: center ? 'center' : undefined, flexShrink: 1 }, even && s.figures, style]}>
      {after === undefined ? children : <>{before}<Text style={s.colon}>:</Text>{after}</>}
    </Text>
  );
}

type ButtonKind = 'sun' | 'main' | 'soft' | 'plain';
/** `main` is the one filled action of a screen, `soft` a second choice beside it, `plain` a text link. `text` may shorten the visible wording. */
export function Button({ label, text, icon, onPress, onPressIn, onPressOut, kind = 'main', disabled, hint, testID, style, wide }: {
  label: string; text?: string; icon?: IconName; onPress(): void; kind?: ButtonKind; disabled?: boolean;
  hint?: string; testID?: string; style?: StyleProp<ViewStyle>; wide?: boolean; onPressIn?(): void; onPressOut?(): void;
}) {
  const ground = useGround();
  const main = kind === 'main' || kind === 'sun';
  const color = main ? ground.onAction : kind === 'soft' ? ground.onSoft : ground.action;
  return (
    <Tap accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled}
      onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} testID={testID} style={[s.button, kind === 'plain' && s.plain, {
        backgroundColor: main ? ground.action : kind === 'soft' ? ground.soft : v3.color.transparent,
      }, wide && s.grow, disabled && s.off, style]}>
      {icon && <View style={s.mark}><Icon name={icon} size={d.icon.inline} color={color} /></View>}
      <Txt role="strong" center color={color}>{text ?? label}</Txt>
    </Tap>
  );
}

export function IconButton({ label, icon, onPress, testID, color, fillColor, disabled, hint, hold }: {
  label: string; icon: IconName; onPress(): void; testID?: string; color?: string; fillColor?: string; disabled?: boolean; hint?: string;
  /** Repeats while the button is held down. */
  hold?: boolean;
}) {
  const ground = useGround();
  const holding = useHold(onPress, !!hold && !disabled);
  return (
    <Tap accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled}
      onPress={onPress} {...holding} testID={testID} depth={0.94} style={[s.icon, { backgroundColor: fillColor ?? ground.soft }, disabled && s.off]}>
      <Icon name={icon} size={d.icon.button} color={color ?? ground.onSoft} />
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

/** A calm panel that groups things that belong together. `on` marks the chosen or current one. */
export function Card({ children, color, on, style, testID }: {
  children: ReactNode; /** From older screens, no effect. */ cut?: keyof typeof d.cut; color?: string; /** From older screens, no effect. */ flat?: boolean;
  on?: boolean; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const ground = useGround();
  return <View testID={testID} style={[s.card, { backgroundColor: color ?? (on ? ground.panelOn : ground.panel) }, style]}>{children}</View>;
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

/** A heading inside a page, with an optional quiet line or a control on its right. */
export function Section({ title, detail, children }: { title: string; detail?: string; children?: ReactNode }) {
  return (
    <View style={s.section}>
      <Txt role="title" header>{title}</Txt>
      {!!detail && <Txt role="small" tone="muted">{detail}</Txt>}
      {children}
    </View>
  );
}

/** One line of a list that opens something. `before` holds a picture, icon or mark, `after` replaces the arrow. */
export function Row({ title, detail, label, before, after, onPress, testID, hint, selected }: {
  title: string; detail?: string; /** Spoken instead of the title and detail. */ label?: string; before?: ReactNode; after?: ReactNode; onPress(): void; testID?: string; hint?: string; selected?: boolean;
}) {
  const ground = useGround();
  return (
    <Tap accessibilityLabel={label ?? (detail ? `${title}. ${detail}` : title)} accessibilityHint={hint} onPress={onPress} testID={testID}
      style={[s.row, selected && { backgroundColor: ground.panelOn }]}>
      {before}
      <View style={s.rowText}>
        <Txt role="strong">{title}</Txt>
        {!!detail && <Txt role="small" tone="muted">{detail}</Txt>}
      </View>
      {after === undefined ? <Icon name="chevron-right" size={d.icon.row} color={ground.muted} /> : after}
    </Tap>
  );
}

/** One of several short choices that may wrap onto more lines. */
export function Chip({ label, spoken, icon, on, onPress, testID, role = 'button' }: {
  label: string; spoken?: string; icon?: IconName; on?: boolean; onPress(): void; testID?: string; role?: 'button' | 'radio' | 'checkbox';
}) {
  const ground = useGround();
  const color = on ? ground.onAction : ground.ink;
  const state = role === 'button' ? undefined : { checked: !!on };
  return (
    <Tap accessibilityRole={role} accessibilityLabel={spoken ?? label} accessibilityState={state} {...(role === 'button' ? undefined : webChoice(role, { checked: !!on }))}
      onPress={onPress} testID={testID} style={[s.chip, { backgroundColor: on ? ground.action : ground.panel }]}>
      {icon && <Icon name={icon} size={d.icon.inline} color={on ? ground.onAction : ground.action} />}
      <Txt color={color}>{label}</Txt>
    </Tap>
  );
}

/** One choice of a few. */
export function Segments<T extends string | number>({ label, options, value, onChange, style }: {
  label: string; options: readonly { value: T; label: string; spoken?: string }[]; value: T; onChange(value: T): void; style?: StyleProp<ViewStyle>;
}) {
  const ground = useGround();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[s.segments, { backgroundColor: ground.soft }, style]}>
      {options.map(option => {
        const checked = option.value === value;
        return (
          <Tap key={option.value} accessibilityRole="radio" accessibilityLabel={option.spoken ?? option.label} accessibilityState={{ checked }}
            {...webChoice('radio', { checked })} onPress={() => { if (!checked) { haptic('selection'); onChange(option.value); } }}
            style={[s.segment, checked && { backgroundColor: ground.action }]}>
            <Txt role={checked ? 'strong' : 'body'} center color={checked ? ground.onAction : ground.ink}>{option.label}</Txt>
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
    <On ground="leaf"><View ref={panel} style={[StyleSheet.absoluteFill, s.layer]} testID={testID} accessibilityViewIsModal onAccessibilityEscape={close}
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
    </View></On>
  );
}

/** From older screens. The app's own color is the light behind a page now. */
export function Glow(_: { height?: number; color?: string; x?: number }) { return null; }

/** Whether a day, set or check-in is done: a plain ring that fills, with a tick at the end. */
export function Done({ size = d.icon.row, level, check = true }: { size?: number; level: number; check?: boolean }) {
  const ground = useGround();
  const reduced = useReduceMotion();
  const up = useSharedValue(level);
  useEffect(() => { up.value = reduced ? level : withSpring(level, hop); }, [level, reduced, up]);
  const motion = useAnimatedStyle(() => ({ opacity: Math.min(1, up.value * 2), transform: [{ scale: 0.6 + 0.4 * up.value }] }));
  return (
    <View style={[s.done, { width: size, height: size, borderRadius: size / 2, borderColor: level > 0 ? ground.mark : ground.track }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: ground.mark, borderRadius: size / 2 }, motion]}>
        {check && <Svg width="100%" height="100%" viewBox="0 0 24 24">
          <Path d="M7 12.5L10.6 16L17 8.8" fill="none" stroke={ground.onMark} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>}
      </Animated.View>
    </View>
  );
}
/** From older screens. */
export function Sun({ size, level, check }: { size: number; level: number; ring?: string; check?: boolean }) {
  return <Done size={size} level={level} check={!!check} />;
}

export { lift };

const s = StyleSheet.create({
  flex: { flex: 1 },
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  off: { opacity: v3.alpha.a50 },
  figures: { fontVariant: ['tabular-nums'] },
  colon: { fontVariant: ['proportional-nums'] },
  button: { minHeight: d.touch + d.gap.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: d.gap.sm, paddingHorizontal: d.gap.xl, paddingVertical: d.gap.sm, borderRadius: d.round.md },
  /** Long or large wording never squeezes the icon beside it. */
  mark: { flexShrink: 0 },
  plain: { minHeight: d.touch, paddingHorizontal: d.gap.sm },
  icon: { width: d.touch, height: d.touch, borderRadius: d.round.full, alignItems: 'center', justifyContent: 'center' },
  card: { padding: d.gap.lg, borderRadius: d.round.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, minHeight: d.touch + d.gap.md, paddingTop: d.gap.sm },
  headTitle: { flex: 1 },
  section: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: d.gap.md, rowGap: d.gap.hair },
  row: { flexDirection: 'row', alignItems: 'center', gap: d.gap.lg, minHeight: d.touch + d.gap.lg, paddingVertical: d.gap.sm, borderRadius: d.round.md },
  rowText: { flex: 1, gap: d.gap.hair },
  chip: { flexDirection: 'row', alignItems: 'center', gap: d.gap.sm, minHeight: d.touch, paddingHorizontal: d.gap.lg, paddingVertical: d.gap.sm, borderRadius: d.round.full },
  segments: { flexDirection: 'row', flexWrap: 'wrap', borderRadius: d.round.md, padding: d.gap.xs, gap: d.gap.xs },
  segment: { flexGrow: 1, flexShrink: 1, minHeight: d.touch, minWidth: d.touch, alignItems: 'center', justifyContent: 'center', paddingHorizontal: d.gap.sm, borderRadius: d.round.sm + d.gap.hair },
  stepper: { flexGrow: 1, flexShrink: 1, alignItems: 'center' },
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch' },
  stepValue: { flexGrow: 1, flexShrink: 1, minHeight: d.touch, minWidth: d.touch, alignItems: 'center', justifyContent: 'center' },
  layer: { justifyContent: 'flex-end', zIndex: v3.layer.sheet },
  scrim: { backgroundColor: shade.scrim },
  // The panel reaches past the bottom edge, so the settle never shows a gap beneath it.
  sheet: { maxHeight: d.sheet.tallest, backgroundColor: leaf.back, borderTopLeftRadius: d.round.xl, borderTopRightRadius: d.round.xl, paddingTop: d.gap.lg, paddingBottom: d.touch, marginBottom: -d.touch + d.gap.md },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, paddingBottom: d.gap.sm },
  sheetBody: { flexGrow: 0, flexShrink: 1 },
  sheetContent: { gap: d.gap.md, paddingVertical: d.gap.sm },
  sheetFoot: { gap: d.gap.sm, paddingTop: d.gap.sm },
  done: { overflow: 'hidden', borderWidth: v3.stroke.outline },
});
