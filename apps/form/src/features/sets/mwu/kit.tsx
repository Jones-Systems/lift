// The parts every version is made of. They hold no layout of their own: each version decides what stands where.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View, type TextProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SimulatedChrome } from '../../../variants/a/frame';
import { Icon, type IconName } from '../../shared/icons';
import { useReduceMotion } from '../../shared/motionProvider';
import { Person } from './person/Person';
import type { MoveFile } from './person/props';
import { boxStyle, colors, fieldStyle, icons, layout, ms, riseBy, round, wordStyle, type BoxProps, type Colors, type Ink, type Space, type StyleName, type WordProps } from './tokens';

type Theme = { name: StyleName; c: Colors; round: (typeof round)[StyleName]; scale: number };
const ThemeContext = createContext<Theme>({ name: 'standard', c: colors.standard, round: round.standard, scale: 1 });
export const useTheme = () => useContext(ThemeContext);
export function Look({ name, scale, children }: { name: StyleName; scale: number; children: ReactNode }) {
  return <ThemeContext.Provider value={{ name, c: colors[name], round: round[name], scale }}>{children}</ThemeContext.Provider>;
}
/** True once text is much larger than usual, so things side by side go below each other. */
export const useRoomy = () => useTheme().scale > 1.3;
/** A small phone: the person gets less room, the words and controls keep theirs. */
export const useShort = () => useWindowDimensions().height < layout.short;

export function Box({ children, testID, label, live, ...box }: BoxProps & { children?: ReactNode; testID?: string; label?: string; live?: boolean }) {
  return <View testID={testID} accessible={label ? true : undefined} accessibilityLabel={label} accessibilityLiveRegion={live ? 'polite' : undefined} style={boxStyle(box, useTheme().c)}>{children}</View>;
}
export function T({ kind, ink, mid, end, tab, strike, under, strong, ...rest }: Omit<TextProps, 'style'> & WordProps) {
  const { name, scale } = useTheme();
  return <Text {...rest} style={wordStyle({ kind, ink, mid, end, tab, strike, under, strong }, name, scale)} />;
}
export const Title = ({ children, mid }: { children: ReactNode; mid?: boolean }) => <T kind="title" mid={mid} accessibilityRole="header">{children}</T>;
export const Glyph = ({ name, ink = 'ink', small }: { name: IconName; ink?: Ink; small?: boolean }) => <Icon name={name} size={small ? icons.small : icons.size} color={useTheme().c[ink]} />;

type TapProps = BoxProps & { children?: ReactNode; onPress?: () => void; id?: string; label?: string; role?: 'button' | 'radio' | 'checkbox' | 'switch' | 'tab' | 'link'; on?: boolean; open?: boolean; down?: Ink; off?: boolean };
/** Anything that can be tapped. Never smaller than a fingertip. */
export function Tap({ children, onPress, id, label, role = 'button', on, open, down, off, tall = layout.target, ...box }: TapProps) {
  const { c } = useTheme(), checks = role === 'radio' || role === 'checkbox' || role === 'switch';
  return (
    <Pressable testID={id} accessibilityRole={role} accessibilityLabel={label} accessibilityState={{ ...(checks ? { checked: !!on } : on !== undefined ? { selected: on } : {}), ...(open !== undefined ? { expanded: open } : {}), disabled: off }} disabled={off} onPress={onPress}
      style={({ pressed }) => [boxStyle({ tall, ...box }, c), pressed && (down ? { backgroundColor: c[down] } : boxStyle({ dim: 0.62 }, c))]}>{children}</Pressable>
  );
}
export function Button({ label, onPress, id, quiet, bare, icon, off, spoken }: { label: string; onPress: () => void; id?: string; quiet?: boolean; /** On a coloured moment. */ bare?: boolean; icon?: IconName; off?: boolean; spoken?: string }) {
  const { round: r } = useTheme(), ink: Ink = quiet || bare ? 'ink' : 'onAccent';
  return (
    <Tap id={id} label={spoken} onPress={onPress} off={off} row mid g={8} tall={56} px={20} py={12} r={r.button} bg={bare ? 'card' : quiet ? 'tint' : 'accent'} down={bare ? 'tint' : quiet ? 'tintDown' : 'accentDown'} dim={off ? 0.45 : undefined}>
      {icon ? <Glyph name={icon} ink={ink} /> : null}<Box shrink><T kind="name" ink={ink} mid>{label}</T></Box>
    </Tap>
  );
}
/** Words that can be tapped, in a full-height target. */
export function Say({ label, onPress, id, ink = 'accent', icon, after, mid, end, spoken, plain }: { label: string; onPress: () => void; id?: string; ink?: Ink; icon?: IconName; after?: IconName; mid?: boolean; end?: boolean; spoken?: string; plain?: boolean }) {
  return (
    <Tap id={id} onPress={onPress} label={spoken} row g={6} atLeast={48} self={mid ? 'center' : end ? 'flex-end' : 'flex-start'}>
      {icon ? <Glyph name={icon} ink={ink} small /> : null}<Box shrink><T kind={plain ? 'body' : 'name'} ink={ink}>{label}</T></Box>{after ? <Glyph name={after} ink={ink} small /> : null}
    </Tap>
  );
}
/** One of a few short answers, as wide as its words. */
export function Chip({ label, on = false, onPress, id, many, bare, spoken, act }: { label: string; on?: boolean; onPress: () => void; id?: string; many?: boolean; bare?: boolean; spoken?: string; /** Does something, rather than being chosen. */ act?: boolean }) {
  const { round: r } = useTheme();
  return <Tap id={id} role={act ? 'button' : many ? 'checkbox' : 'radio'} on={act ? undefined : on} label={spoken} onPress={onPress} mid tall={46} px={16} py={8} r={r.chip} bg={on ? 'ink' : bare ? 'card' : 'tint'} down={on ? undefined : 'tintDown'}><T ink={on ? 'paper' : 'ink'} strong={on}>{label}</T></Tap>;
}
export const Chips = ({ children, label, g = 8, mid }: { children: ReactNode; label?: string; g?: 6 | 8 | 10; mid?: boolean }) => <View accessibilityRole="radiogroup" accessibilityLabel={label}><Box row wrap g={g} mid={mid}>{children}</Box></View>;
export function RoundTap({ icon, label, onPress, id, bg = 'tint', off }: { icon: IconName; label: string; onPress: () => void; id?: string; bg?: Ink; off?: boolean }) {
  return <Tap id={id} label={label} onPress={onPress} mid wide={48} tall={48} r={24} bg={bg} down="tintDown" off={off} dim={off ? 0.45 : undefined}><Glyph name={icon} /></Tap>;
}
export function Switch({ label, line, on, onPress, id }: { label: string; line?: string; on: boolean; onPress: () => void; id?: string }) {
  return (
    <Tap id={id} role="switch" on={on} label={label} onPress={onPress} row g={12} py={6}>
      <Box fill={1}><T strong>{label}</T>{line ? <T kind="small" ink="soft">{line}</T> : null}</Box>
      <Box wide={52} high={32} r={16} p={4} bg={on ? 'accent' : 'line'} items={on ? 'flex-end' : 'flex-start'}><Box wide={24} high={24} r={12} bg="card" /></Box>
    </Tap>
  );
}
/** The round tick at the start of something you can do in any order. */
export const Tick = ({ on, off }: { on: boolean; off?: boolean }) => <Box mid wide={30} high={30} r={15} bg={on ? 'accent' : 'tint'} dim={off ? 0.5 : undefined}>{on ? <Glyph name="check" ink="onAccent" small /> : null}</Box>;

/** What just changed, with Undo beside it. */
export function Changed({ text, onUndo, id = 'undo', ink = 'ink' }: { text: string; onUndo?: (() => void) | null; id?: string; ink?: Ink }) {
  return <Rise key={text}><Box row g={12} live><Box shrink><T kind="small" ink={ink}>{text}</T></Box>{onUndo ? <Say id={id} label="Undo" icon="undo-2" onPress={onUndo} spoken={`Undo. ${text}`} /> : null}</Box></Rise>;
}
export function Field({ value, onChange, hint, label, id, onDone }: { value: string; onChange: (text: string) => void; hint: string; label: string; id?: string; onDone?: () => void }) {
  const { name, scale, c } = useTheme();
  return <TextInput testID={id} value={value} onChangeText={onChange} placeholder={hint} placeholderTextColor={c.soft} accessibilityLabel={label} onSubmitEditing={onDone} returnKeyType="done" style={fieldStyle(name, scale)} />;
}

const SafeContext = createContext({ top: 0, bottom: 0 });
/** The whole screen, with one calm colour behind it. The colour changes softly between moments, then stays. */
export function Screen({ bg = 'paper', children }: { bg?: Ink; children: ReactNode }) {
  const { c } = useTheme(), still = useReduceMotion(), insets = useSafeAreaInsets(), [shown, setShown] = useState({ from: bg, to: bg }), [x] = useState(() => new Animated.Value(1));
  if (shown.to !== bg) setShown({ from: shown.to, to: bg });
  useEffect(() => { if (still || shown.from === shown.to) { x.setValue(1); return; } x.setValue(0); Animated.timing(x, { toValue: 1, duration: ms.tone, useNativeDriver: false }).start(); }, [x, still, shown]);
  const tall = useWindowDimensions().height >= layout.tall && Platform.OS === 'web', safe = { top: Math.max(insets.top, tall ? layout.islandTop : layout.safeTop), bottom: Math.max(insets.bottom, tall ? layout.homeBar : layout.safeBottom) };
  return (
    <Animated.View style={[boxStyle({ fill: 1, items: 'center' }, c), { backgroundColor: x.interpolate({ inputRange: [0, 1], outputRange: [c[shown.from], c[shown.to]] }) }]}>
      <View style={[boxStyle({ fill: 1, clip: true, wide: '100%' }, c), { maxWidth: layout.widest, paddingTop: safe.top }]}><SafeContext.Provider value={safe}>{children}</SafeContext.Provider>{tall ? <SimulatedChrome /> : null}</View>
    </Animated.View>
  );
}
/** Back or close on the left, one quiet way on at the right. The middle says where this is, if that helps. */
export function Bar({ onBack, close, middle, right, onRight, rightId = 'bar-right' }: { onBack?: () => void; close?: boolean; middle?: string; right?: string; onRight?: () => void; rightId?: string }) {
  const roomy = useRoomy();
  return (
    <Box><Box row ends px={12} tall={48}>
      <Box fill={1} items="flex-start">{onBack ? <Tap id="back" label={close ? 'Close' : 'Back'} onPress={onBack} mid wide={48}><Glyph name={close ? 'x' : 'arrow-left'} /></Tap> : null}</Box>
      {middle && !roomy ? <Box shrink><T kind="small" ink="soft" mid tab numberOfLines={1}>{middle}</T></Box> : null}
      <Box fill={1} items="flex-end">{right && onRight ? <Tap id={rightId} onPress={onRight} mid px={8}><T kind="small" strong ink="accent" numberOfLines={1}>{right}</T></Tap> : null}</Box>
    </Box>{middle && roomy ? <Box px={20}><T kind="small" ink="soft" tab>{middle}</T></Box> : null}</Box>
  );
}
/** Fills the height, and scrolls once there is more than fits. */
export function Scroll({ children, px = 20, g, keyed, mid }: { children: ReactNode; px?: 0 | 20 | 24; g?: 0 | 8 | 12 | 16 | 20 | 24; keyed?: string; /** Stands in the middle while it fits. */ mid?: boolean }) {
  const ref = useRef<ScrollView | null>(null), { c } = useTheme();
  useEffect(() => { ref.current?.scrollTo?.({ y: 0, animated: false }); }, [keyed]);
  return <ScrollView ref={ref} style={boxStyle({ fill: 1 }, c)} contentContainerStyle={[boxStyle({ px, pb: 16, g }, c), { flexGrow: 1 }, mid && { justifyContent: 'center' }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>;
}
/** What stays in reach under the thumb. `flush` when the tab bar follows. */
export function Foot({ children, flush }: { children: ReactNode; flush?: boolean }) {
  const { bottom } = useContext(SafeContext), { c } = useTheme();
  return <View style={[boxStyle({ px: 20, pt: 10, g: 4 }, c), { paddingBottom: flush ? 10 : bottom }]}>{children}</View>;
}
export const useSafeBottom = () => useContext(SafeContext).bottom;
/** Goes sideways, and lets the next thing show at the edge. `at` brings that child into view. */
export function Side({ children, g = 8, label, at, each = 0, low }: { children: ReactNode; g?: Space; label?: string; at?: number; /** Rough width of one child, for scrolling to it. */ each?: number; low?: boolean }) {
  const { c } = useTheme(), ref = useRef<ScrollView | null>(null), still = useReduceMotion();
  useEffect(() => { if (at !== undefined && each) { const id = setTimeout(() => ref.current?.scrollTo?.({ x: Math.max(0, at * (each + g) - each), animated: !still }), 30); return () => clearTimeout(id); } return undefined; }, [at, each, g, still]);
  return <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={label} style={[boxStyle({ out: 20 }, c), { flexGrow: 0 }]} contentContainerStyle={boxStyle({ g, px: 20, items: low ? 'flex-end' : 'center' }, c)}>{children}</ScrollView>;
}

/** Comes in with a short rise, once. With reduced motion it is simply there. */
export function Rise({ children, fill }: { children: ReactNode; fill?: number }) {
  const still = useReduceMotion(), [x] = useState(() => new Animated.Value(still ? 1 : 0)), { c } = useTheme();
  useEffect(() => { if (still) x.setValue(1); else Animated.timing(x, { toValue: 1, duration: ms.rise, useNativeDriver: false }).start(); }, [x, still]);
  return <Animated.View style={[boxStyle({ fill }, c), { opacity: x, transform: [{ translateY: x.interpolate({ inputRange: [0, 1], outputRange: [riseBy, 0] }) }] }]}>{children}</Animated.View>;
}
/** Marks what changed with a soft colour that fades. `mark` is whatever would be different after a change. */
export function Marked({ mark, children, ink = 'calm', r = 12, px = 0 }: { mark: string; children: ReactNode; ink?: Ink; r?: number; px?: Space }) {
  const { c } = useTheme(), [x] = useState(() => new Animated.Value(0)), first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } x.setValue(1); Animated.timing(x, { toValue: 0, duration: ms.mark, delay: 300, useNativeDriver: false }).start(); }, [mark, x]);
  return <View style={boxStyle({ r, px, clip: true }, c)}><Animated.View pointerEvents="none" style={[boxStyle({ cover: true, bg: ink }, c), { opacity: x }]} />{children}</View>;
}
/** A width or place that travels to its new value, then stops. */
export function useGlide(to: number): Animated.Value {
  const still = useReduceMotion(), [x] = useState(() => new Animated.Value(to));
  useEffect(() => { if (still) x.setValue(to); else Animated.timing(x, { toValue: to, duration: ms.glide, useNativeDriver: false }).start(); }, [x, to, still]);
  return x;
}
/** A slim bar that fills from the left. */
export function Fill({ share, high = 6, ink = 'accent', bg = 'card' }: { share: number; high?: number; ink?: Ink; bg?: Ink }) {
  const { c } = useTheme(), x = useGlide(Math.max(0, Math.min(1, share)));
  return <Box high={high} r={high / 2} bg={bg} clip><Animated.View style={[boxStyle({ high, r: high / 2, bg: ink }, c), { width: x.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></Box>;
}
/** A small sheet over the screen. The dimmed part closes it. */
export function Sheet({ children, onClose, title }: { children: ReactNode; onClose: () => void; title: string }) {
  const { c } = useTheme(), bottom = useSafeBottom();
  return (
    <View accessibilityViewIsModal style={[boxStyle({ cover: true }, c), { backgroundColor: layout.scrim, justifyContent: 'flex-end' }]}>
      <Pressable testID="sheet-away" accessibilityLabel="Close" onPress={onClose} style={boxStyle({ fill: 1 }, c)} />
      <View style={[boxStyle({ bg: 'paper', clip: true }, c), { borderTopLeftRadius: layout.sheet, borderTopRightRadius: layout.sheet, maxHeight: layout.sheetMost, paddingBottom: bottom }]}>
        <Box row ends pt={12} px={20} g={12}><Box shrink><T kind="head" accessibilityRole="header">{title}</T></Box><Tap id="sheet-close" label="Close" onPress={onClose} mid wide={48}><Glyph name="x" ink="soft" /></Tap></Box>
        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={boxStyle({ px: 20, pb: 8, g: 12 }, c)} showsVerticalScrollIndicator={false}>{children}</ScrollView>
      </View>
    </View>
  );
}
/** The 3D person in a box of its own. One rep on request; `loop` keeps going while a part is under way. */
export function Figure({ move, on = 'paper', name, at, high, fill, loop, empty, button = true }: { move: MoveFile; /** The bar without plates. */ empty?: boolean; on?: Ink; name: string; at?: number; high?: number; fill?: number; loop?: boolean; button?: boolean }) {
  const { c } = useTheme(), still = useReduceMotion(), [asks, setAsks] = useState(0);
  return (
    <Box high={high} fill={fill} clip>
      <Box cover><Person move={move} back={c[on]} rep={asks} at={at} loop={!!loop && !still} empty={empty} label={`A person showing: ${name.toLowerCase()}`} /></Box>
      {button && (!loop || still) ? <Box cover items="flex-end" low px={fill ? 12 : 0}><Tap id={`show-${move}`} label={`Show one ${name.toLowerCase()}`} onPress={() => setAsks((n) => n + 1)} row g={6} px={14} mb={8} r={24} bg={on === 'paper' ? 'tint' : 'card'} down="tintDown"><Glyph name="play" small /><T kind="small" strong>Show me</T></Tap></Box> : null}
    </Box>
  );
}
