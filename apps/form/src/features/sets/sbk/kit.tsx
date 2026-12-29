// The few pieces all ten versions are built from. Each reads the skin around it, so an idea can be judged apart from its
// dress. Sizes come in as props or from tokens.ts.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { growth, layout, leading, px, shade, skins, type Skin } from './tokens';

export type UI = { skin: Skin; /** Reduced motion: things appear in place and nothing plays by itself. */ calm: boolean; scale: number; w: number; h: number; top: number; bottom: number };
export const UIContext = createContext<UI>({ skin: skins.standard, calm: false, scale: 1, w: 402, h: 874, top: layout.top, bottom: 0 });
export const useUI = () => {
  const ui = useContext(UIContext);
  return { ...ui, short: ui.h < layout.small, narrow: ui.w < layout.narrow, /** Large text: things side by side go under each other. */ roomy: ui.scale > layout.roomy };
};

/* ---------------- boxes and words ---------------- */

type BoxProps = {
  children?: ReactNode; p?: number; x?: number; y?: number; t?: number; b?: number; l?: number; r?: number; mt?: number; mb?: number; ml?: number; mx?: number;
  gap?: number; /** Space between wrapped lines, where it differs from the gap. */ gy?: number; row?: boolean; wrap?: boolean; center?: boolean; middle?: boolean; between?: boolean; end?: boolean; base?: boolean; flex?: number | boolean; bg?: string; round?: number; w?: number | `${number}%`; h?: number | `${number}%`; minH?: number; border?: string;
  fill?: boolean; clip?: boolean; style?: StyleProp<ViewStyle>; testID?: string;
};
export function boxStyle(b: BoxProps): ViewStyle {
  return {
    padding: b.p, paddingHorizontal: b.x, paddingVertical: b.y, paddingTop: b.t, paddingBottom: b.b, paddingLeft: b.l, paddingRight: b.r, marginTop: b.mt, marginBottom: b.mb, marginLeft: b.ml, marginHorizontal: b.mx,
    gap: b.gap, rowGap: b.gy, flexDirection: b.row ? 'row' : 'column', flexWrap: b.wrap ? 'wrap' : 'nowrap',
    alignItems: b.base ? 'baseline' : b.row ? 'center' : b.center ? 'center' : undefined, justifyContent: b.between ? 'space-between' : b.middle ? 'center' : b.end ? 'flex-end' : undefined,
    flex: b.flex === true ? 1 : b.flex === false ? undefined : b.flex, backgroundColor: b.bg, borderRadius: b.round, width: b.w, height: b.h, minHeight: b.minH, overflow: b.clip ? 'hidden' : undefined,
    ...(b.border ? { borderWidth: layout.hair, borderColor: b.border } : null),
    ...(b.fill ? { position: 'absolute' as const, top: 0, right: 0, bottom: 0, left: 0 } : null),
  };
}
export const Box = ({ children, style, testID, ...b }: BoxProps) => <View testID={testID} style={[boxStyle(b), style]}>{children}</View>;

type Role = keyof Skin['size'];
export type TxtProps = {
  children?: ReactNode; role?: Role; color?: string; soft?: boolean; strong?: boolean; aside?: boolean; accent?: boolean; center?: boolean; size?: number; struck?: boolean; under?: boolean; bg?: string; flex?: boolean; header?: boolean;
  live?: boolean; lines?: number; style?: StyleProp<TextStyle>; testID?: string; onPress?: () => void; label?: string;
};
export function useType() {
  const { skin, scale } = useUI();
  return (role: Role, o: { size?: number; strong?: boolean; aside?: boolean } = {}): TextStyle => {
    const big = role === 'title' || role === 'heading', figure = role === 'number' || role === 'huge', size = (o.size ?? skin.size[role]) * Math.min(scale, growth[role]);
    return {
      fontFamily: o.aside ? skin.aside : big ? skin.display : figure ? skin.number : o.strong ? skin.strong : role === 'read' ? skin.read : skin.text,
      fontSize: size, lineHeight: Math.round(size * leading[role]), letterSpacing: role === 'huge' ? px.letterHuge : role === 'title' ? px.letterTight : undefined, fontVariant: role === 'huge' ? ['tabular-nums'] : undefined,
    };
  };
}
export function Txt({ children, role = 'body', color, soft, strong, aside, accent, center, size, struck, under, bg, flex, header, live, lines, style, testID, onPress, label }: TxtProps) {
  const { skin } = useUI(), type = useType();
  return (
    <Text testID={testID} numberOfLines={lines} onPress={onPress} accessibilityLabel={label} accessibilityRole={header ? 'header' : onPress ? 'button' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined} allowFontScaling={false}
      style={[type(role, { size, strong, aside }), { color: color ?? (accent ? skin.accent : soft ? skin.soft : skin.ink), textAlign: center ? 'center' : undefined, textDecorationLine: struck ? 'line-through' : under ? 'underline' : 'none', backgroundColor: bg, flexShrink: 1, flex: flex ? 1 : undefined }, style]}>
      {children}
    </Text>
  );
}
export const Glyph = ({ name, color, size = layout.icon }: { name: IconName; color?: string; size?: number }) => { const { skin } = useUI(); return <Icon name={name} size={size} color={color ?? skin.ink} />; };

/* ---------------- touch ---------------- */

type TapProps = BoxProps & { onPress: () => void; label?: string; hint?: string; selected?: boolean; disabled?: boolean; role?: 'button' | 'radio' | 'checkbox' | 'tab' | 'link'; expanded?: boolean };
export function Tap({ children, onPress, label, hint, selected, disabled, role = 'button', expanded, style, testID, ...b }: TapProps) {
  return (
    <Pressable testID={testID} onPress={onPress} disabled={disabled} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled, expanded, ...(role === 'radio' || role === 'checkbox' ? { checked: !!selected } : { selected }) }}
      style={({ pressed }) => [boxStyle({ minH: layout.target, ...b }), { opacity: disabled ? shade.off : pressed ? shade.pressed : 1 }, style]}>
      {children}
    </Pressable>
  );
}
/** `main` once per screen at most; `quiet` beside it; `plain` for a way out in words. */
export function Button({ label, onPress, kind = 'main', icon, disabled, on, flex, testID, hint, small }: { label: string; onPress: () => void; kind?: 'main' | 'quiet' | 'plain'; icon?: IconName; disabled?: boolean; /** Sits on a tone rather than on paper. */ on?: boolean; flex?: boolean; testID?: string; hint?: string; small?: boolean }) {
  const { skin } = useUI();
  const bg = kind === 'main' ? skin.accent : kind === 'quiet' ? (on ? skin.raised : skin.quiet) : undefined;
  const color = kind === 'main' ? skin.onAccent : kind === 'quiet' ? skin.ink : skin.accent;
  return (
    <Tap testID={testID} label={label} hint={hint} onPress={onPress} disabled={disabled} row middle gap={9} minH={small ? layout.target : skin.button} x={kind === 'plain' ? 6 : 20} y={8} round={skin.radius} bg={bg} flex={flex}>
      {icon ? <Glyph name={icon} color={color} size={20} /> : null}
      <Txt strong color={color} center size={skin.size.body} under={kind === 'plain'}>{label}</Txt>
    </Tap>
  );
}
/** Minus and plus with the value between them. They never move while the value changes. */
export function Stepper({ value, unit, label, onLess, onMore, on, wide, testID, less, more }: { value: string; /** Under the value, where two steppers share a line. */ unit?: string; label: string; onLess: () => void; onMore: () => void; on?: boolean; wide?: boolean; testID?: string; less?: boolean; more?: boolean }) {
  const { skin } = useUI(), color = skin.ink, bg = on ? skin.raised : skin.quiet;
  const end = (name: 'minus' | 'plus', go: () => void, off?: boolean) => (
    <Tap testID={testID ? `${testID}-${name}` : undefined} onPress={go} disabled={off} label={`${name === 'minus' ? 'Less' : 'More'}: ${label}`} w={layout.target} h={layout.target} center middle round={layout.target / 2} bg={bg}><Glyph name={name} color={color} size={20} /></Tap>
  );
  return (
    <Box row between gap={6} flex={wide}>
      {end('minus', onLess, less)}
      <View accessible accessibilityLabel={`${label}: ${value}${unit ? ` ${unit}` : ''}`} style={boxStyle({ center: true, flex: true })}><Txt role="number" size={skin.size.heading} color={color} center lines={1}>{value}</Txt>{unit ? <Txt role="small" soft center lines={1}>{unit}</Txt> : null}</View>
      {end('plus', onMore, more)}
    </Box>
  );
}
/** One choice of a few, side by side, or under each other when the words are large. */
export function Choices<T extends string>({ value, options, onChange, label, testID, on: raised }: { value: T | null; options: readonly { id: T; label: string }[]; onChange: (v: T) => void; label: string; testID?: string; /** Sits on a tone rather than on paper. */ on?: boolean }) {
  const { skin, roomy } = useUI();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={boxStyle({ row: !roomy, gap: layout.choice, wrap: true })}>
      {options.map((o) => { const on = o.id === value; return (
        <Tap key={o.id} testID={testID ? `${testID}-${o.id}` : undefined} role="radio" selected={on} onPress={() => onChange(o.id)} x={16} y={8} middle round={skin.radius} bg={on ? skin.accent : raised ? skin.raised : skin.quiet}>
          <Txt strong={on} color={on ? skin.onAccent : skin.ink}>{o.label}</Txt>
        </Tap>); })}
    </View>
  );
}
/** A small text action inside a line of words, still 48 points tall to a finger. */
export const Word = ({ label, onPress, icon, color, testID }: { label: string; onPress: () => void; icon?: IconName; color?: string; testID?: string }) => {
  const { skin } = useUI();
  return <Tap style={GIVE} testID={testID} label={label} onPress={onPress} row gap={6} x={2}>{icon ? <Glyph name={icon} size={18} color={color ?? skin.accent} /> : null}<Txt role="small" strong color={color ?? skin.accent} under={!icon}>{label}</Txt></Tap>;
};

/* ---------------- motion ---------------- */

/** Comes in once, a little from below, then rests. With reduced motion it is simply there. */
export function Appear({ children, delay = 0, from = 14, style }: { children: ReactNode; delay?: number; from?: number; style?: StyleProp<ViewStyle> }) {
  const { calm } = useUI(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => { if (calm) { v.setValue(1); return undefined; } const a = Animated.timing(v, { toValue: 1, duration: 340, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }); a.start(); return () => a.stop(); }, [calm, delay, v]);
  return <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }, style]}>{children}</Animated.View>;
}
/** A number that glides to its next value, for heights, widths and places. */
export function useGlide(to: number, ms = 320): Animated.Value {
  const { calm } = useUI(), v = useRef(new Animated.Value(to)).current;
  useEffect(() => { if (calm) { v.setValue(to); return undefined; } const a = Animated.timing(v, { toValue: to, duration: ms, easing: Easing.out(Easing.cubic), useNativeDriver: false }); a.start(); return () => a.stop(); }, [to, ms, calm, v]);
  return v;
}

/* ---------------- a page and its tabs ---------------- */

export type Tab = 'today' | 'plan' | 'workout' | 'coach' | 'progress';
const TABS: readonly { id: Tab; label: string; icon: IconName }[] = [
  { id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' }, { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' },
];
export function Tabs({ tab, onTab, names }: { tab: Tab; onTab: (t: Tab) => void; names?: Partial<Record<Tab, string>> }) {
  const { skin, bottom, scale } = useUI();
  return (
    <View accessibilityRole="tablist" style={boxStyle({ row: true, x: 6, b: bottom, bg: skin.raised })}>
      {TABS.map((t) => { const on = t.id === tab; return (
        <Tap key={t.id} testID={`sbk-tab-${t.id}`} role="tab" label={names?.[t.id] ?? t.label} selected={on} onPress={() => onTab(t.id)} flex center middle gap={2} minH={layout.tab}>
          <Box x={15} y={4} round={16} bg={on ? skin.tint : undefined}><Glyph name={t.icon} color={on ? skin.accent : skin.soft} /></Box>
          <Txt role="small" size={layout.tabLabel * Math.min(scale, 1.15) / Math.min(scale, 2.2)} strong={on} color={on ? skin.accent : skin.soft} lines={1}>{names?.[t.id] ?? t.label}</Txt>
        </Tap>); })}
    </View>
  );
}
/** One screen: words that scroll, and what must stay in reach pinned under them. */
export function Page({ children, foot, tabs, bg, gap = 16, pad = true, scrollKey, top, cap }: { children: ReactNode; foot?: ReactNode; tabs?: ReactNode; bg?: string; gap?: number; pad?: boolean; scrollKey?: string; /** Fixed above the scrolling part. */ top?: ReactNode; /** The tone of the very top, where the first block runs up to it. */ cap?: string }) {
  const ui = useUI(), { skin } = ui, scroll = useRef<ScrollView | null>(null);
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [scrollKey]);
  return (
    <Box flex bg={bg ?? skin.paper}>
      <Box h={ui.top} bg={cap} />
      {top}
      <ScrollView ref={scroll} style={FLEX} contentContainerStyle={boxStyle({ x: pad ? skin.gutter : undefined, t: cap ? undefined : 8, b: 24, gap })} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {foot ? <Box x={skin.gutter} t={10} b={tabs ? 10 : 18 + ui.bottom} gap={8} bg={bg ?? skin.paper}>{foot}</Box> : null}
      {tabs}
    </Box>
  );
}
const FLEX: ViewStyle = { flex: 1 };

/** Back, or close, at the top left, with room for one quiet thing at the right. */
export function Bar({ back, onBack, right, color }: { back: string; onBack: () => void; right?: ReactNode; color?: string }) {
  const { skin } = useUI();
  return <Box row between x={skin.gutter - 8} minH={layout.target}><Tap testID="sbk-back" onPress={onBack} label={back} row gap={4} x={4}><Glyph name="chevron-left" color={color ?? skin.accent} /><Txt strong color={color ?? skin.accent}>{back}</Txt></Tap>{right}</Box>;
}
export function Field({ value, onChange, label, placeholder, lines, onSend, testID, tone }: { value: string; onChange: (v: string) => void; label: string; placeholder?: string; lines?: number; onSend?: () => void; testID?: string; tone?: Role }) {
  const { skin } = useUI(), type = useType();
  return (
    <Box row gap={8} bg={skin.raised} round={skin.radius} border={skin.line} l={16} r={onSend ? 4 : 16} style={lines ? TOP : undefined}>
      <TextInput testID={testID} value={value} onChangeText={onChange} accessibilityLabel={label} placeholder={placeholder} placeholderTextColor={skin.soft} multiline={!!lines} numberOfLines={lines} onSubmitEditing={onSend} allowFontScaling={false}
        style={[type(tone ?? 'body'), INPUT, { color: skin.ink, minHeight: lines ? type(tone ?? 'body').lineHeight! * lines + 24 : layout.target }]} />
      {onSend ? <Tap testID={testID ? `${testID}-send` : undefined} label="Send" onPress={onSend} w={layout.target} h={layout.target} center middle><Glyph name="send" color={skin.accent} /></Tap> : null}
    </Box>
  );
}
const TOP: ViewStyle = { alignItems: 'flex-start' };
const GIVE: ViewStyle = { flexShrink: 1 };
const INPUT = { flex: 1, minWidth: 0, paddingVertical: layout.top - 2, outlineStyle: 'none' } as unknown as TextStyle;

/* ---------------- taking things back ---------------- */

/** What was, what is, and one word that takes the last change back. The word shows beside the thing that changed. */
export function useUndo<T>(first: T): { now: T; set: (next: T, what?: string, where?: string) => void; undo: () => void; what: string | null; where: string | null } {
  const [s, setS] = useState<{ now: T; was: { v: T } | null; what: string | null; where: string | null }>({ now: first, was: null, what: null, where: null });
  const set = useCallback((next: T, what?: string, where?: string) => setS((old) => ({ now: next, was: what ? { v: old.now } : null, what: what ?? null, where: where ?? null })), []);
  const undo = useCallback(() => setS((old) => (old.was ? { now: old.was.v, was: null, what: null, where: null } : old)), []);
  return { now: s.now, set, undo, what: s.what, where: s.where };
}
export function Undo({ what, onUndo }: { what: string | null; onUndo: () => void }) {
  if (!what) return null;
  return <Appear from={6}><Box row between gap={10}><Txt role="small" live soft flex>{what}</Txt><Word testID="sbk-undo" label="Undo" icon="undo-2" onPress={onUndo} /></Box></Appear>;
}

/* ---------------- telling the page around us ---------------- */

/** Called on load and whenever the screen changes. */
export const ScreenContext = createContext<(screen: string) => void>(() => undefined);
export function useScreen(name: string): void { const tell = useContext(ScreenContext); useEffect(() => { tell(name); }, [name, tell]); }
export type VersionProps = { /** A named moment to open at, from `&state=`. */ start?: string };
