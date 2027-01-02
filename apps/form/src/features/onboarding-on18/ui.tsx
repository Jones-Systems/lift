// The parts every screen of this flow is made of. They read one look from context, so a person can change it anywhere.
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../shared/icons';
import type { StageLook } from './figure/stageProps';
import { NOT_FORM, sourceOf, type SourceId } from './sources';
import { clearScale, face, fadeOut, layout, pace, palette, see, size, space, type, type Palette, type TypeRole } from './tokens';

export type Look = Readonly<{ id: StageLook; p: Palette; scale: number; large: boolean; calm: boolean }>;
const LookContext = createContext<Look>({ id: 'gallery', p: palette.gallery, scale: 1, large: false, calm: false });
export const LookProvider = LookContext.Provider;
export const useLook = () => useContext(LookContext);
export const lookOf = (id: StageLook, textScale: number, calm: boolean): Look => ({ id, p: palette[id], scale: textScale * (id === 'clear' ? clearScale : 1), large: textScale > 1.3, calm });

type Tone = 'ink' | 'soft' | 'lit' | 'warn' | 'onAction' | 'onLit';
export function T({ role = 'body', tone = 'ink', style, ...rest }: Omit<TextProps, 'role'> & { role?: TypeRole; tone?: Tone; style?: StyleProp<TextStyle> }) {
  const { p, scale } = useLook(), r = type[role], k = Math.min(scale, r.cap * (scale > 1 ? 1 : scale));
  const color = tone === 'ink' ? p.ink : tone === 'soft' ? p.soft : tone === 'lit' ? p.litText : tone === 'warn' ? p.warn : tone === 'onAction' ? p.onAction : p.onLit;
  return <Text maxFontSizeMultiplier={r.cap} {...rest} style={[{ fontFamily: face[r.font], fontSize: r.size * k, lineHeight: r.line * k, color }, style]} />;
}

const EASE = Easing.bezier(0.22, 0.8, 0.24, 1);
/** Words that arrive from the side the camera is travelling to, while it travels. They can be read and tapped at once. */
export function Travel({ from, order = 0, children, style }: { from: 1 | -1; order?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { calm } = useLook(), at = useSharedValue(calm ? 1 : 0);
  useEffect(() => { at.value = calm ? 1 : withDelay(order * 45, withTiming(1, { duration: pace.turn, easing: EASE })); }, [at, calm, order]);
  const moving = useAnimatedStyle(() => ({ opacity: see.from + (1 - see.from) * at.value, transform: [{ translateX: (1 - at.value) * from * pace.travel }] }));
  return <Reanimated.View pointerEvents="box-none" style={[style, moving]}>{children}</Reanimated.View>;
}
/** A reply that settles into its place each time it says something new. */
export function Settle({ on, children, style }: { on: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { calm } = useLook(), at = useSharedValue(1);
  useEffect(() => { if (calm) { at.value = 1; return; } at.value = 0; at.value = withTiming(1, { duration: pace.reply, easing: EASE }); }, [at, calm, on]);
  const moving = useAnimatedStyle(() => ({ opacity: see.from + (1 - see.from) * at.value, transform: [{ translateY: (1 - at.value) * pace.rise }] }));
  return <Reanimated.View style={[style, moving]}>{children}</Reanimated.View>;
}

export function Button({ label, onPress, disabled, kind = 'main', icon, testID, style, hint }: { label: string; onPress: () => void; disabled?: boolean; kind?: 'main' | 'quiet' | 'plain'; icon?: IconName; testID?: string; style?: StyleProp<ViewStyle>; hint?: string }) {
  const { p } = useLook(), main = kind === 'main';
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} accessibilityHint={hint} onPress={disabled ? undefined : onPress} testID={testID}
      style={({ pressed }) => [s.button, main && { backgroundColor: p.action }, kind === 'quiet' && { backgroundColor: p.quiet, borderWidth: size.line, borderColor: p.edge }, disabled && { opacity: see.disabled }, pressed && !disabled && s.pressed, style]}>
      <T role="strong" tone={main ? 'onAction' : 'ink'} style={s.center}>{label}</T>
      {icon ? <Icon name={icon} size="inline" color={main ? p.onAction : p.ink} /> : null}
    </Pressable>
  );
}
/** Plain words that act, such as Undo. Underlined, so they do not depend on colour. */
export function Act({ label, onPress, testID, spoken }: { label: string; onPress: () => void; testID?: string; spoken?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={spoken ?? label} onPress={onPress} testID={testID} hitSlop={space.s} style={({ pressed }) => [s.act, pressed && { opacity: see.dim }]}>
      <T role="smallStrong" style={s.under}>{label}</T>
    </Pressable>
  );
}
export function RoundButton({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID?: string }) {
  const { p } = useLook();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} testID={testID} style={({ pressed }) => [s.round, pressed && { backgroundColor: p.pressed }]}><Icon name={icon} size="standard" color={p.ink} /></Pressable>;
}
/** The small filled question mark. */
export function Help({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const { p } = useLook();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} testID={testID} style={s.helpTarget}>
      {({ pressed }) => <View style={[s.help, { backgroundColor: p.help }, pressed && { opacity: see.dim }]}><T role="smallStrong" maxFontSizeMultiplier={1} style={[s.helpMark, { color: p.onHelp }]}>?</T></View>}
    </Pressable>
  );
}

/** The mark beside an answer. It lights the way a muscle does. */
export function Mark({ on, square }: { on: boolean; square?: boolean }) {
  const { p, calm } = useLook(), at = useSharedValue(on ? 1 : 0);
  useEffect(() => { at.value = withTiming(on ? 1 : 0, { duration: calm ? 0 : pace.light, easing: EASE }); }, [at, calm, on]);
  const lit = useAnimatedStyle(() => ({ opacity: at.value, transform: [{ scale: 0.6 + 0.4 * at.value }] }));
  return (
    <View style={[s.mark, square && s.markSquare, { borderColor: on ? p.lit : p.edge }]}>
      <Reanimated.View style={[s.markFill, square && s.markFillSquare, { backgroundColor: p.lit }, lit]}><Icon name="check" size="inline" color={p.onLit} /></Reanimated.View>
    </View>
  );
}
export function Option({ label, detail, on, many, onPress, testID, style }: { label: string; detail?: string; on: boolean; many?: boolean; onPress: () => void; testID?: string; style?: StyleProp<ViewStyle> }) {
  const { p } = useLook();
  return (
    <Pressable accessibilityRole={many ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }} accessibilityLabel={detail ? `${label}. ${detail}` : label} onPress={onPress} testID={testID}
      style={({ pressed }) => [s.option, on && { backgroundColor: p.quietOn }, pressed && { backgroundColor: p.pressed }, style]}>
      <Mark on={on} square={many} />
      <View style={s.fill}><T role="option">{label}</T>{detail ? <T role="small" tone="soft">{detail}</T> : null}</View>
    </Pressable>
  );
}
export function Chip({ label, detail, on, onPress, testID, many, style, spoken }: { label: string; detail?: string; on: boolean; onPress: () => void; testID?: string; many?: boolean; style?: StyleProp<ViewStyle>; spoken?: string }) {
  const { p, id } = useLook();
  return (
    <Pressable accessibilityRole={many ? 'checkbox' : 'radio'} accessibilityState={{ checked: on }} accessibilityLabel={spoken ?? (detail ? `${label}. ${detail}` : label)} onPress={onPress} testID={testID}
      style={({ pressed }) => [s.chip, { backgroundColor: on ? p.lit : p.quiet, borderColor: on ? p.lit : p.edge }, pressed && s.pressed, style]}>
      <T role="strong" tone={on ? 'onLit' : 'ink'} style={s.center}>{label}</T>
      {detail ? <T role="small" tone={on ? 'onLit' : 'soft'} style={s.center}>{detail}</T> : null}
    </Pressable>
  );
}

/** Choices that wrap when there is height for it, and run off the edge in one line on a short phone. */
export function Choices({ children }: { children: ReactNode }) {
  const short = useWindowDimensions().height < layout.short;
  return short ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.bleedIn} accessibilityRole="radiogroup" keyboardShouldPersistTaps="handled">{children}</ScrollView> : <View style={s.wrap} accessibilityRole="radiogroup">{children}</View>;
}

/** What an answer means, said right where it was given. Undo and the source stand beside it. */
export function Reply({ text, source, onSource, onUndo, lead }: { text: string; source?: SourceId; onSource?: (id: SourceId) => void; onUndo?: () => void; lead?: string }) {
  return (
    <Settle on={text} style={s.reply}>
      <View accessibilityLiveRegion="polite"><T role="body">{lead ? <T role="strong" tone="lit">{lead} </T> : null}{text}</T></View>
      {source || onUndo ? <View style={s.replyActs}>
        {onUndo ? <Act label="Undo" onPress={onUndo} testID="on18-undo" /> : null}
        {source && onSource ? <Act label="See the study" onPress={() => onSource(source)} testID={`on18-source-${source}`} /> : null}
      </View> : null}
    </Settle>
  );
}

export function SourceView({ id, applied }: { id: SourceId; applied?: string }) {
  const { p } = useLook(), src = sourceOf(id);
  return (
    <View style={s.source}>
      <T role="smallStrong" tone="lit">{src.kind}</T>
      <T role="heading">{src.found}</T>
      {applied ? <T role="body">{applied}</T> : null}
      {src.limit ? <T role="body" tone="soft"><T role="strong">Keep in mind. </T>{src.limit}</T> : null}
      {src.cites.map((c) => (
        <Pressable key={c.url} accessibilityRole="link" accessibilityLabel={`Open the source: ${c.text}`} onPress={() => void Linking.openURL(c.url)} style={({ pressed }) => [s.cite, { backgroundColor: p.sheetSoft }, pressed && { opacity: see.dim }]}>
          <T role="small" style={s.fill}>{c.text}</T><Icon name="external-link" size="inline" color={p.ink} />
        </Pressable>
      ))}
      <T role="small" tone="soft">{NOT_FORM}</T>
    </View>
  );
}

/** More detail on demand, over the lower part of the screen. The body stays in view above it. */
export function Sheet({ title, onClose, children, footer, testID }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; testID?: string }) {
  const { p, calm, large } = useLook(), insets = useSafeAreaInsets(), at = useSharedValue(calm ? 1 : 0), box = useRef<View | null>(null);
  useEffect(() => { at.value = calm ? 1 : withTiming(1, { duration: pace.sheet, easing: EASE }); }, [at, calm]);
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const before = document.activeElement as HTMLElement | null, el = box.current as unknown as HTMLElement | null;
    el?.querySelector<HTMLElement>('[role=button]')?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { close.current(); return; }
      if (e.key !== 'Tab' || !el) return;
      const all = [...el.querySelectorAll<HTMLElement>('[tabindex="0"],button,a[href]')], first = all[0], last = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); before?.focus?.({ preventScroll: true }); };
  }, []);
  const veil = useAnimatedStyle(() => ({ opacity: at.value })), up = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - at.value) * 60 }], opacity: see.from + (1 - see.from) * at.value }));
  return (
    <View style={s.over} ref={box} accessibilityViewIsModal testID={testID}>
      <Reanimated.View style={[StyleSheet.absoluteFill, { backgroundColor: p.veil }, veil]}><Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={StyleSheet.absoluteFill} focusable={false} /></Reanimated.View>
      <Reanimated.View style={[s.sheet, { backgroundColor: p.sheet, maxHeight: `${(large ? layout.sheetLarge : layout.sheetMax) * 100}%` }, up]}>
        <View style={s.sheetHead}><T role="title" accessibilityRole="header" style={s.fill}>{title}</T><RoundButton icon="x" label="Close" onPress={onClose} testID="on18-sheet-close" /></View>
        <ScrollView contentContainerStyle={[s.sheetBody, { paddingBottom: footer ? space.l : insets.bottom + space.xxl }]} showsVerticalScrollIndicator={false}>{children}{large ? footer : null}</ScrollView>
        {footer && !large ? <View style={[s.sheetFoot, { paddingBottom: insets.bottom + space.l }]}>{footer}</View> : null}
      </Reanimated.View>
    </View>
  );
}

export const s = StyleSheet.create({
  fill: { flex: 1 }, center: { textAlign: 'center' }, under: { textDecorationLine: 'underline' }, pressed: { transform: [{ scale: 0.98 }] },
  row: { flexDirection: 'row', alignItems: 'center' }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s }, bleed: { marginHorizontal: -space.xl, flexGrow: 0, flexShrink: 0 }, bleedIn: { gap: space.s, paddingHorizontal: space.xl },
  /** Words that go on below fade out, so nothing is cut through the middle of a line. */ fade: (Platform.OS === 'web' ? { maskImage: fadeOut, WebkitMaskImage: fadeOut } : {}) as ViewStyle,
  button: { minHeight: size.action, borderRadius: size.pill, paddingHorizontal: space.xxl, paddingVertical: space.m, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  act: { minHeight: size.target, justifyContent: 'center' }, round: { width: size.target, height: size.target, borderRadius: size.pill, alignItems: 'center', justifyContent: 'center' },
  helpTarget: { width: size.target, height: size.target, alignItems: 'center', justifyContent: 'center' }, help: { width: size.help, height: size.help, borderRadius: size.help, alignItems: 'center', justifyContent: 'center' }, helpMark: { textAlign: 'center' },
  mark: { width: size.mark, height: size.mark, borderRadius: size.mark, borderWidth: size.edge, alignItems: 'center', justifyContent: 'center' }, markSquare: { borderRadius: space.s },
  markFill: { position: 'absolute', width: size.mark, height: size.mark, borderRadius: size.mark, alignItems: 'center', justifyContent: 'center' }, markFillSquare: { borderRadius: space.s },
  option: { minHeight: size.option, borderRadius: size.radius, paddingVertical: space.s, paddingHorizontal: space.m, flexDirection: 'row', alignItems: 'center', gap: space.m },
  chip: { minHeight: size.target, borderRadius: size.pill, borderWidth: size.line, paddingHorizontal: space.l, paddingVertical: space.s, alignItems: 'center', justifyContent: 'center' },
  reply: { gap: space.none }, replyActs: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
  source: { gap: space.m }, cite: { minHeight: size.target, borderRadius: size.radius, paddingHorizontal: space.l, paddingVertical: space.m, flexDirection: 'row', alignItems: 'center', gap: space.m },
  over: { position: 'absolute', top: space.none, right: space.none, bottom: space.none, left: space.none, justifyContent: 'flex-end' }, sheet: { borderTopLeftRadius: size.sheetRadius, borderTopRightRadius: size.sheetRadius },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: space.xl, paddingLeft: space.xl, paddingRight: space.s, gap: space.s }, sheetBody: { paddingHorizontal: space.xl, paddingTop: space.s, gap: space.l }, sheetFoot: { paddingHorizontal: space.xl, paddingTop: space.m, gap: space.s },
});
