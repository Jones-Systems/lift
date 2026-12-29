// The parts every version is made of. They hold no layout of their own: each version decides what stands where.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View, type TextProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../shared/icons';
import { useReduceMotion } from '../../shared/motionProvider';
import { Person } from './person/Person';
import type { MoveFile } from './person/props';
import { boxStyle, colors, fieldStyle, icons, layout, ms, riseBy, round, sheetStyle, wordStyle, type BoxProps, type Colors, type Ink, type StyleName, type WordProps } from './tokens';

type Theme = { name: StyleName; c: Colors; round: (typeof round)[StyleName]; scale: number };
const ThemeContext = createContext<Theme>({ name: 'standard', c: colors.standard, round: round.standard, scale: 1 });
export const useTheme = () => useContext(ThemeContext);
export function Look({ name, scale, children }: { name: StyleName; scale: number; children: ReactNode }) {
  return <ThemeContext.Provider value={{ name, c: colors[name], round: round[name], scale }}>{children}</ThemeContext.Provider>;
}
/** True once text is much larger than usual, so things side by side go below each other. */
export const useRoomy = () => useTheme().scale > 1.3;
/** True on a phone with little height, where a list shows less at once. */
export const useShort = () => useWindowDimensions().height < layout.short;

export function Box({ children, testID, label, live, ...box }: BoxProps & { children?: ReactNode; testID?: string; label?: string; live?: boolean }) {
  return <View testID={testID} accessible={label ? true : undefined} accessibilityLabel={label} accessibilityLiveRegion={live ? 'polite' : undefined} style={boxStyle(box, useTheme().c)}>{children}</View>;
}
export function T({ kind, ink, mid, end, tab, strike, under, strong, reach, airy, ...rest }: Omit<TextProps, 'style'> & WordProps) {
  const { name, scale } = useTheme();
  return <Text {...rest} style={wordStyle({ kind, ink, mid, end, tab, strike, under, strong, reach, airy }, name, rest.maxFontSizeMultiplier ? Math.min(scale, rest.maxFontSizeMultiplier) : scale)} />;
}
export const Glyph = ({ name, ink = 'ink', small, big }: { name: IconName; ink?: Ink; small?: boolean; big?: boolean }) => <Icon name={name} size={big ? icons.big : small ? icons.small : icons.size} color={useTheme().c[ink]} />;
/** A box to check, outlined so it can be seen on every background. */
export const Tick = ({ on }: { on: boolean }) => <Box mid wide={28} tall={28} r={9} bg={on ? 'accent' : 'card'} ring={on ? 'accent' : 'soft'}>{on ? <Glyph name="check" ink="onAccent" small /> : null}</Box>;

type TapProps =BoxProps & { children?: ReactNode; onPress?: () => void; id?: string; label?: string; role?: 'button' | 'radio' | 'checkbox' | 'tab' | 'link'; on?: boolean; open?: boolean; down?: Ink; off?: boolean };
/** Anything that can be tapped. Never smaller than a fingertip. */
export function Tap({ children, onPress, id, label, role = 'button', on, open, down, off, tall = layout.target, ...box }: TapProps) {
  const { c } = useTheme();
  return (
    <Pressable testID={id} accessibilityRole={role} accessibilityLabel={label} accessibilityState={{ ...(role === 'radio' || role === 'checkbox' ? { checked: !!on } : on !== undefined ? { selected: on } : {}), ...(open !== undefined ? { expanded: open } : {}), disabled: off }} disabled={off} onPress={onPress}
      style={({ pressed }) => [boxStyle({ tall, ...box }, c), pressed && (down ? { backgroundColor: c[down] } : boxStyle({ dim: 0.62 }, c))]}>{children}</Pressable>
  );
}
export function Button({ label, onPress, id, quiet, bare, icon, off }: { label: string; onPress: () => void; id?: string; quiet?: boolean; /** On a colored moment. */ bare?: boolean; icon?: IconName; off?: boolean }) {
  const { round: r } = useTheme(), ink: Ink = quiet || bare ? 'ink' : 'onAccent';
  return (
    <Tap id={id} onPress={onPress} off={off} row mid g={8} tall={56} px={20} py={12} r={r.button} bg={bare ? 'card' : quiet ? 'tint' : 'accent'} down={bare ? 'tint' : quiet ? 'tintDown' : 'accentDown'} dim={off ? 0.45 : undefined}>
      {icon ? <Glyph name={icon} ink={ink} /> : null}<Box shrink><T kind="name" ink={ink} mid>{label}</T></Box>
    </Tap>
  );
}
/** Words that can be tapped, in a full-height target. */
export function Say({ label, onPress, id, ink = 'accent', icon, after, mid, end, spoken, plain }: { label: string; onPress: () => void; id?: string; ink?: Ink; icon?: IconName; after?: IconName; mid?: boolean; end?: boolean; spoken?: string; plain?: boolean }) {
  return (
    <Tap id={id} onPress={onPress} label={spoken} row g={6} wide={undefined} self={mid ? 'center' : end ? 'flex-end' : 'flex-start'}>
      {icon ? <Glyph name={icon} ink={ink} small /> : null}<Box shrink><T kind={plain ? 'body' : 'name'} ink={ink}>{label}</T></Box>{after ? <Glyph name={after} ink={ink} small /> : null}
    </Tap>
  );
}
/** One of a few short answers, as wide as its words. */
export function Chip({ label, on, onPress, id, many, bare, spoken }: { label: string; on: boolean; onPress: () => void; id?: string; many?: boolean; bare?: boolean; spoken?: string }) {
  const { round: r } = useTheme();
  return <Tap id={id} role={many ? 'checkbox' : 'radio'} on={on} label={spoken} onPress={onPress} mid tall={46} px={16} py={8} r={r.chip} bg={on ? 'ink' : bare ? 'card' : 'tint'} down={on ? undefined : 'tintDown'}><T ink={on ? 'paper' : 'ink'} strong={on}>{label}</T></Tap>;
}
export const Chips = ({ children, label, g = 8 }: { children: ReactNode; label?: string; g?: 6 | 8 | 10 }) => <View accessibilityRole="radiogroup" accessibilityLabel={label}><Box row wrap g={g}>{children}</Box></View>;

/** What just changed, with Undo beside it. */
export function Changed({ text, onUndo, id = 'undo', ink = 'ink' }: { text: string; onUndo?: () => void; id?: string; ink?: Ink }) {
  return (
    <Rise key={text}><Box row ends g={12} live><Box shrink fill={1}><T kind="small" ink={ink}>{text}</T></Box>{onUndo ? <Say id={id} label="Undo" icon="undo-2" onPress={onUndo} spoken={`Undo. ${text}`} /> : null}</Box></Rise>
  );
}
export function Field({ value, onChange, hint, label, id, tall, grow, digits, onDone }: { value: string; onChange: (text: string) => void; hint: string; label: string; id?: string; tall?: boolean; /** Beside a button in a row. */ grow?: boolean; /** A number, with the number keys. */ digits?: boolean; onDone?: () => void }) {
  const { name, scale, c } = useTheme();
  return <TextInput testID={id} value={value} onChangeText={onChange} placeholder={hint} placeholderTextColor={c.soft} accessibilityLabel={label} multiline={tall} onSubmitEditing={onDone} returnKeyType="done" keyboardType={digits ? 'decimal-pad' : 'default'} maxLength={digits ? 5 : undefined} style={fieldStyle(name, scale, !!tall, !!grow, digits)} />;
}

/** The whole screen, with one calm color behind it. The color changes softly between parts of a story, then stays. */
export function Screen({ bg = 'paper', foot, children }: { bg?: Ink; /** A panel at the bottom whose color runs to the edge of the screen. */ foot?: Ink; children: ReactNode }) {
  const { c } = useTheme(), still = useReduceMotion(), insets = useSafeAreaInsets(), [shown, setShown] = useState({ from: bg, to: bg }), [x] = useState(() => new Animated.Value(1));
  if (shown.to !== bg) setShown({ from: shown.to, to: bg });
  useEffect(() => { if (still) { x.setValue(1); return; } x.setValue(0); Animated.timing(x, { toValue: 1, duration: ms.tone, useNativeDriver: false }).start(); }, [x, still, shown]);
  return (
    <Animated.View style={[boxStyle({ fill: 1, items: 'center' }, c), { backgroundColor: x.interpolate({ inputRange: [0, 1], outputRange: [c[shown.from], c[shown.to]] }) }]}>
      <View style={[boxStyle({ fill: 1, clip: true }, c), { width: '100%', maxWidth: layout.widest, paddingTop: Math.max(insets.top, layout.safeTop), paddingBottom: foot ? 0 : Math.max(insets.bottom, layout.safeBottom) }]}>{children}{foot ? <Box bg={foot} tall={Math.max(insets.bottom, layout.safeBottom)} /> : null}</View>
    </Animated.View>
  );
}
/** Back on the left, "Finish later" on the right. The middle says where this is, if that helps. */
export function Bar({ onBack, onLater, middle }: { onBack?: () => void; onLater?: () => void; middle?: string }) {
  return (
    <Box row ends px={12} tall={48}>
      <Box wide={100} items="flex-start">{onBack ? <Tap id="back" label="Back" onPress={onBack} mid wide={48}><Glyph name="arrow-left" /></Tap> : null}</Box>
      {middle ? <Box shrink><T kind="small" ink="soft" mid numberOfLines={1}>{middle}</T></Box> : null}
      <Box wide={100} items="flex-end">{onLater ? <Tap id="later" onPress={onLater} mid px={8}><T kind="small" ink="soft" numberOfLines={1}>Finish later</T></Tap> : null}</Box>
    </Box>
  );
}
/** Fills the height, and scrolls once there is more than fits. */
export function Scroll({ children, px = layout.side, g, keyed }: { children: ReactNode; px?: 0 | 20 | 24; g?: 0 | 8 | 12 | 16 | 20 | 24; keyed?: string }) {
  const ref = useRef<ScrollView | null>(null), { c } = useTheme();
  useEffect(() => { ref.current?.scrollTo?.({ y: 0, animated: false }); }, [keyed]);
  return <ScrollView ref={ref} style={boxStyle({ fill: 1 }, c)} contentContainerStyle={[boxStyle({ px, pb: 16, g }, c), { flexGrow: 1 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>;
}
export const Foot = ({ children }: { children: ReactNode }) => <Box px={20} pt={10} pb={4} g={4}>{children}</Box>;
/** Goes sideways, and lets the next thing show at the edge. */
export function Side({ children, g = 10, label, to }: { children: ReactNode; g?: 6 | 8 | 10 | 12 | 16; label?: string; /** Brings this many points in from the start into view. */ to?: number }) {
  const { c } = useTheme(), still = useReduceMotion(), ref = useRef<ScrollView | null>(null), was = useRef(false);
  useEffect(() => { if (to === undefined) return; ref.current?.scrollTo?.({ x: Math.max(0, to), animated: was.current && !still }); was.current = true; }, [to, still]);
  return <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={label} style={[boxStyle({ out: 20 }, c), { flexGrow: 0 }]} contentContainerStyle={boxStyle({ g, px: 20 }, c)}>{children}</ScrollView>;
}

/** Comes in with a short rise, once. With reduced motion it is simply there. */
export function Rise({ children, fill }: { children: ReactNode; fill?: number }) {
  const still = useReduceMotion(), [x] = useState(() => new Animated.Value(still ? 1 : 0)), { c } = useTheme();
  useEffect(() => { if (still) x.setValue(1); else Animated.timing(x, { toValue: 1, duration: ms.rise, useNativeDriver: false }).start(); }, [x, still]);
  return <Animated.View style={[boxStyle({ fill }, c), { opacity: x, transform: [{ translateY: x.interpolate({ inputRange: [0, 1], outputRange: [riseBy, 0] }) }] }]}>{children}</Animated.View>;
}
/** Marks the line that changed with a soft color that fades. `mark` is whatever would be different after a change. */
export function Marked({ mark, children, ink = 'calm', r = 12, px = 0 }: { mark: string; children: ReactNode; ink?: Ink; r?: number; px?: 0 | 8 | 10 | 12 }) {
  const { c } = useTheme(), still = useReduceMotion(), [x] = useState(() => new Animated.Value(0)), first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } x.setValue(1); Animated.timing(x, { toValue: 0, duration: ms.mark, delay: still ? ms.mark : 300, useNativeDriver: false }).start(); }, [mark, x, still]);
  return (
    <View style={boxStyle({ px }, c)}>
      <Animated.View pointerEvents="none" style={[boxStyle({ cover: true, halo: true, r, bg: ink }, c), { opacity: x }]} />{children}
    </View>
  );
}
/** A small sheet over the screen. The dimmed part closes it. */
export function Sheet({ children, onClose, title }: { children: ReactNode; onClose: () => void; title: string }) {
  const { c } = useTheme(), insets = useSafeAreaInsets();
  return (
    <View accessibilityViewIsModal style={[boxStyle({ cover: true }, c), { backgroundColor: layout.scrim, justifyContent: 'flex-end' }]}>
      <Pressable testID="sheet-away" accessibilityLabel="Close" onPress={onClose} style={boxStyle({ fill: 1 }, c)} />
      <View style={[boxStyle({ bg: 'paper', clip: true }, c), sheetStyle(Math.max(insets.bottom, layout.safeBottom))]}>
        <Box row ends pt={12} px={20} g={12}><Box shrink><T kind="head" accessibilityRole="header">{title}</T></Box><Tap id="sheet-close" label="Close" onPress={onClose} mid wide={48}><Glyph name="x" ink="soft" /></Tap></Box>
        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={boxStyle({ px: 20, pb: 8, g: 12 }, c)} showsVerticalScrollIndicator={false}>{children}</ScrollView>
      </View>
    </View>
  );
}
/** The 3D person in a box of its own. `once` shows one rep as it appears; with reduced motion only the button does. */
export function Figure({ move, on = 'paper', name, once, at, tall, fill, demo, button = true }: { move: MoveFile; on?: Ink; name: string; once?: boolean; at?: number; tall?: number; fill?: number; demo?: boolean; button?: boolean }) {
  const roomy = useRoomy(), stacked = demo && roomy;
  const { c } = useTheme(), still = useReduceMotion(), [asks, setAsks] = useState(0);
  return (
    <Box tall={tall} fill={fill} grow={demo} clip>
      <Box grow tall={demo ? layout.demo : undefined}><Box cover><Person move={move} back={c[on]} rep={(once && !still ? 1 : 0) + asks} at={at} label={`A person showing: ${name.toLowerCase()}`} /></Box></Box>
      {button ? <Box cover={!stacked} items="flex-end">{stacked ? null : <Box fill={1} />}<Tap id={`show-${move}`} label={`Show one ${name.toLowerCase()}`} onPress={() => setAsks((n) => n + 1)} row g={6} px={14} mb={8} mr={fill === undefined && !demo ? 0 : 16} r={24} bg="card" down="tint"><Glyph name="play" small /><T kind="small" strong>Show me</T></Tap></Box> : null}
    </Box>
  );
}
