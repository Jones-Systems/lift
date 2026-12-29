// The parts the ten layouts are built from. Sizes and colours are named in tokens.ts; layout amounts are plain props here.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { person, type PersonId } from './data';
import type { Store } from './state';
import { size, type, type Kind, type Look, face, space } from './tokens';

export type Frame = { look: Look; scale: number; calm: boolean; title: string; store: Store };
const Context = createContext<Frame | null>(null);
export const FrameProvider = Context.Provider;
export function useFrame(): Frame { const f = useContext(Context); if (!f) throw new Error('This part needs a layout around it'); return f; }
export const useStoreNow = (): Store => useFrame().store;

/** True on a short phone, or when large text leaves the same little room. */
export function useRoom() {
  const w = useWindowDimensions(), { scale } = useFrame(), high = Math.min(w.height, size.phoneHigh), wide = Math.min(w.width, size.phone);
  return { high, wide, short: high < 740, big: scale > 1.25, tight: high / scale < 700 };
}
/** Follows the reduce-motion setting, or `&motion=reduced`. */
export function useCalm(asked: boolean): boolean {
  const [calm, setCalm] = useState(asked);
  useEffect(() => { if (asked) return undefined; let on = true; void AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (on && v) setCalm(true); }); return () => { on = false; }; }, [asked]);
  return calm;
}
/** Tells the page round the preview which version is on screen, after the gallery's own first message. */
export function useScreen(step: string): void {
  const { title } = useFrame();
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const timer = setTimeout(() => window.parent?.postMessage({ type: 'form-preview:screen', screen: title }, '*'), 0);
    return () => clearTimeout(timer);
  }, [title, step]);
}

/* ---------------- space and words ---------------- */
export type BoxProps = {
  children?: ReactNode; p?: number; px?: number; py?: number; pt?: number; pb?: number; mt?: number; mb?: number; ml?: number; gap?: number; row?: boolean; wrap?: boolean; between?: boolean; middle?: boolean; end?: boolean;
  center?: boolean; f?: number; bg?: string; r?: number; h?: number; w?: number | `${number}%`; min?: number; edge?: string; lift?: boolean; clip?: boolean; at?: { t?: number; l?: number; r?: number; b?: number }; style?: StyleProp<ViewStyle>; id?: string;
};
export function boxStyle(b: BoxProps, look: Look): StyleProp<ViewStyle> {
  return [{
    padding: b.p, paddingHorizontal: b.px, paddingVertical: b.py, paddingTop: b.pt, paddingBottom: b.pb, marginTop: b.mt, marginBottom: b.mb, marginLeft: b.ml, gap: b.gap, flexDirection: b.row ? 'row' : 'column', flexWrap: b.wrap ? 'wrap' : 'nowrap',
    justifyContent: b.between ? 'space-between' : b.end ? 'flex-end' : b.middle ? 'center' : undefined, alignItems: b.center ? 'center' : undefined, flex: b.f, minHeight: b.min, backgroundColor: b.bg, borderRadius: b.r, height: b.h, width: b.w,
  }, b.edge ? { borderWidth: space.s1, borderColor: b.edge } : null, b.lift && look.shadow !== 'none' ? { boxShadow: look.shadow } : null, b.clip ? { overflow: 'hidden' } : null, b.at ? { position: 'absolute', top: b.at.t, left: b.at.l, right: b.at.r, bottom: b.at.b } : null, b.style];
}
export function Box(props: BoxProps) { const { look } = useFrame(); return <View testID={props.id} style={boxStyle(props, look)}>{props.children}</View>; }

type WordProps = { k?: Kind; children: ReactNode; c?: string; soft?: boolean; mid?: boolean; f?: number; lines?: number; id?: string; style?: StyleProp<TextStyle>; label?: string };
export function useType(k: Kind) {
  const { look, scale } = useFrame(), title = k === 'display' || k === 'title' || k === 'heading', s = type[k];
  // Titles grow less than reading text, so a sentence keeps its shape at large sizes.
  const grow = title ? Math.min(scale, 1 + (scale - 1) * 0.5) * (k === 'heading' ? 1 : look.titleScale) : scale;
  return { fontSize: s.size * grow, lineHeight: s.line * grow, fontFamily: s.font ?? look.titleFont };
}
export function W({ k = 'body', children, c, soft, mid, f, lines, id, style, label }: WordProps) {
  const { look } = useFrame(), title = k === 'display' || k === 'title' || k === 'heading';
  return <Text testID={id} numberOfLines={lines} accessibilityLabel={label} accessibilityRole={title ? 'header' : undefined} style={[useType(k), { color: c ?? (soft ? look.soft : look.ink), textAlign: mid ? 'center' : 'left', flex: f, fontVariant: ['lining-nums'] }, style]}>{children}</Text>;
}
export function Glyph({ name, s = 22, c }: { name: IconName; s?: number; c?: string }) { const { look } = useFrame(); return <Icon name={name} size={s} color={c ?? look.ink} />; }

/* ---------------- things to tap ---------------- */
type TapProps = BoxProps & { onPress: () => void; label?: string; role?: 'button' | 'radio' | 'tab' | 'checkbox' | 'switch'; on?: boolean; off?: boolean; open?: boolean };
export function Tap({ onPress, label, role = 'button', on, off, open, children, ...b }: TapProps) {
  const { look } = useFrame();
  const state = role === 'radio' || role === 'checkbox' || role === 'switch' ? { checked: !!on, disabled: off } : { selected: on, expanded: open, disabled: off };
  return <Pressable testID={b.id} accessibilityRole={role} accessibilityLabel={label} accessibilityState={state} disabled={off} onPress={onPress}
    style={({ pressed }) => [boxStyle({ min: size.target, middle: !b.row, ...b }, look), pressed ? { opacity: space.s0_65 } : null]}>{children}</Pressable>;
}
export function Button({ text, onPress, quiet, icon, id, off, f, slim }: { text: string; onPress: () => void; quiet?: boolean; icon?: IconName; id?: string; off?: boolean; f?: number; slim?: boolean }) {
  const { look } = useFrame(), c = quiet ? look.accent : look.onAccent;
  return <Tap id={id} onPress={onPress} off={off} row center middle gap={10} style={{ maxWidth: '100%' }} f={f} px={slim ? 18 : 24} py={slim ? 10 : 14} min={slim ? size.target : size.button} r={40} bg={off ? look.line : quiet ? look.pale : look.accent}>
    {icon ? <Glyph name={icon} s={20} c={off ? look.soft : c} /> : null}<W k="strong" c={off ? look.soft : c} mid style={{ flexShrink: 1 }}>{text}</W>
  </Tap>;
}
/** A choice in words only, for the second most likely thing to do. */
export function Plain({ text, onPress, id, icon, label, c }: { text: string; onPress: () => void; id?: string; icon?: IconName; label?: string; c?: string }) {
  const { look } = useFrame();
  return <Tap id={id} onPress={onPress} label={label} row center gap={8} py={6} px={4}>{icon ? <Glyph name={icon} s={20} c={c ?? look.accent} /> : null}<W k="strong" c={c ?? look.accent} style={{ flexShrink: 1 }}>{text}</W></Tap>;
}
export function Round({ name, onPress, label, id, solid }: { name: IconName; onPress: () => void; label: string; id?: string; solid?: boolean }) {
  const { look } = useFrame();
  return <Tap id={id} onPress={onPress} label={label} center middle w={48} h={48} r={24} bg={solid ? look.accent : look.pale}><Glyph name={name} c={solid ? look.onAccent : look.ink} /></Tap>;
}
export function Choice({ text, on, onPress, id, role = 'radio' }: { text: string; on: boolean; onPress: () => void; id?: string; role?: 'radio' | 'checkbox' | 'tab' }) {
  const { look } = useFrame();
  return <Tap id={id} role={role} on={on} onPress={onPress} style={{ maxWidth: '100%' }} px={18} py={10} r={26} bg={on ? look.accent : look.pale}><W k={on ? 'strong' : 'body'} c={on ? look.onAccent : look.ink}>{text}</W></Tap>;
}
/** One line of a list where one thing can be chosen. */
export function Pick({ text, on, onPress, id }: { text: string; on: boolean; onPress: () => void; id?: string }) {
  const { look } = useFrame();
  return <Tap id={id} role="radio" on={on} onPress={onPress} row center gap={14} py={8}>
    <Box w={24} h={24} r={12} center middle edge={on ? look.accent : look.soft} bg={on ? look.accent : undefined}>{on ? <Glyph name="check" s={16} c={look.onAccent} /> : null}</Box><W f={1} k={on ? 'strong' : 'body'}>{text}</W>
  </Tap>;
}
/** The first letter of someone's name. It never tries to be a face. */
export function Letter({ who, s = 48, on, light }: { who: PersonId | 'you'; s?: number; on?: boolean; /** On a toned ground. */ light?: boolean }) {
  const { look } = useFrame();
  return <Box w={s} h={s} r={s / 2} center middle bg={on ? look.accent : light ? look.panel : look.tone}><Text allowFontScaling={false} accessible={false} style={{ fontFamily: face.serifMedium, fontSize: s * 0.46, lineHeight: s * 0.62, color: on ? look.onAccent : look.ink }}>{who === 'you' ? 'A' : person(who).first}</Text></Box>;
}

export function Field({ value, onChange, hint, id, onSend, f, high }: { value: string; onChange: (v: string) => void; hint: string; id?: string; onSend?: () => void; f?: number; high?: number }) {
  const { look } = useFrame(), { wide } = useRoom(), words = useType('body');
  // The field grows with what is in it, so a whole sentence can be read before it is sent.
  const lines = Math.min(3, Math.ceil(((value || hint).length * words.fontSize * 0.52) / (wide - (f ? 160 : 130))) || 1), tall = Math.max(high ?? 52, lines * words.lineHeight + 28);
  return <TextInput testID={id} accessibilityLabel={hint} value={value} onChangeText={onChange} placeholder={hint} placeholderTextColor={look.soft} multiline blurOnSubmit={!!onSend} onSubmitEditing={onSend} returnKeyType="send"
    style={[words, { flex: f, minWidth: 0, height: tall, paddingHorizontal: space.s18, paddingVertical: space.s12, borderRadius: high ? 18 : 24, backgroundColor: look.panel, borderWidth: space.s1, borderColor: look.soft, color: look.ink, textAlignVertical: 'top' }]} />;
}

/* ---------------- change, and taking it back ---------------- */
/** Fades what is new into its place once, then stays still. */
export function Enter({ id, children, from = 'up', f, style }: { id: string; children: ReactNode; from?: 'up' | 'right' | 'left' | 'sheet'; f?: number; style?: StyleProp<ViewStyle> }) {
  const { look, calm } = useFrame(), v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => {
    if (calm) { v.setValue(1); return undefined; }
    v.setValue(0); const a = Animated.timing(v, { toValue: 1, duration: look.ms, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: Platform.OS !== 'web' }); a.start(); return () => a.stop();
  }, [id, calm, look.ms, v]);
  const far = from === 'up' ? 14 : from === 'right' ? 44 : from === 'left' ? -44 : 360, move = v.interpolate({ inputRange: [0, 1], outputRange: [far, 0] });
  return <Animated.View style={[{ flex: f, opacity: from === 'sheet' ? 1 : v, transform: [from === 'up' || from === 'sheet' ? { translateY: move } : { translateX: move }] }, style]}>{children}</Animated.View>;
}
/** Says what changed, in the place where it changed, with Undo beside it. */
export function Changed({ where, mid }: { where: string; mid?: boolean }) {
  const { look, store } = useFrame(); if (store.change?.where !== where) return null;
  return <Enter id={store.change.text}><View accessibilityLiveRegion="polite"><Box row wrap center middle={mid} gap={6} id={`changed-${where}`}><Glyph name="check" s={20} c={look.accent} /><W k="body" style={{ flexShrink: 1 }}>{store.change.text}</W><Plain id="undo" text="Undo" onPress={store.undo} /></Box></View></Enter>;
}

/* ---------------- the screen itself ---------------- */
const TABS: readonly [string, IconName][] = [['Today', 'house'], ['Plan', 'calendar-days'], ['Community', 'users-round'], ['Coach', 'message-circle'], ['Progress', 'chart-no-axes-combined']];
/** The same tab bar as the rest of Form. Only Community is part of this preview, and the others say so. */
export function Tabs() {
  const { look, scale } = useFrame(), [asked, setAsked] = useState<string | null>(null);
  useEffect(() => { if (!asked) return undefined; const x = setTimeout(() => setAsked(null), 2600); return () => clearTimeout(x); }, [asked]);
  return <View style={{ backgroundColor: look.panel, borderTopWidth: space.s1, borderTopColor: look.line }}>
    {asked ? <Box at={{ t: -58, l: 24, r: 24 }} bg={look.panel} r={26} lift py={12} px={18}><W k="small" mid>{asked} opens from here in the app.</W></Box> : null}
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', paddingTop: space.s5, paddingBottom: space.s8 }}>{TABS.map(([name, icon]) => { const on = name === 'Community'; return <Tap key={name} id={`tab-${name.toLowerCase()}`} role="tab" on={on} label={name} f={1} center middle gap={1} onPress={() => setAsked(on ? null : name)}>
      <Box w={52} h={28} r={16} center middle bg={on ? look.tone : undefined}><Glyph name={icon} s={22} c={on ? look.accent : look.soft} /></Box>
      <Text allowFontScaling={false} numberOfLines={1} style={{ fontFamily: face.label, fontSize: 13 * Math.min(scale, 1.1), lineHeight: space.s17, color: on ? look.accent : look.soft }}>{name}</Text></Tap>; })}</View>
  </View>;
}
/** `head` and `foot` stay put. The middle scrolls only when large text needs it to. */
export function Screen({ step, head, foot, children, tabs, still, toEnd, bg, pad = true }: { step: string; head?: ReactNode; foot?: ReactNode; children: ReactNode; tabs?: boolean; still?: boolean; /** What was opened last stands at the end of the page. */ toEnd?: boolean; bg?: string; pad?: boolean }) {
  const { look, calm } = useFrame(), { short, big } = useRoom(), scroller = useRef<ScrollView>(null); useScreen(step);
  useEffect(() => { if (!toEnd) { scroller.current?.scrollTo?.({ y: 0, animated: false }); return undefined; } const x = setTimeout(() => scroller.current?.scrollToEnd?.({ animated: !calm }), 60); return () => clearTimeout(x); }, [step, toEnd, calm]);
  const px = pad ? size.gutter : 0;
  return <View testID={`lc2-${step}`} style={{ flex: 1, backgroundColor: bg ?? look.page, paddingTop: short ? size.topShort : size.topTall }}>
    {head ? <Box px={size.gutter}>{head}</Box> : null}
    {still && !big ? <Box f={1} px={px} style={{ minHeight: 0 }}>{children}</Box>
      : <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: px, paddingBottom: space.s16 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>}
    {foot ? <Box px={size.gutter} pt={10} pb={tabs ? 12 : short ? size.foot : 26}>{foot}</Box> : null}
    {tabs ? <Tabs /> : null}
  </View>;
}
/** The line at the top: back on the left, one quiet control on the right. */
export function Bar({ back, onBack, title, right }: { back?: string; onBack?: () => void; title?: string; right?: ReactNode }) {
  const { look } = useFrame();
  return <Box row center between min={48} gap={12}>{onBack ? <Tap id="back" onPress={onBack} label={`Back to ${back ?? 'Community'}`} row center gap={6} style={{ flexShrink: 1 }}><Glyph name="chevron-left" c={look.accent} /><W k="body" c={look.accent} style={{ flexShrink: 1 }}>{back ?? 'Community'}</W></Tap> : <W k="smallStrong" soft style={{ flexShrink: 1 }}>{title ?? 'Community'}</W>}{right}</Box>;
}
/** A panel from the bottom. It covers the screen only while one decision is being made. */
export function Sheet({ title, onClose, children, id }: { title: string; onClose: () => void; children: ReactNode; id: string }) {
  const { look } = useFrame(); useScreen(id);
  useEffect(() => { if (Platform.OS !== 'web') return undefined; const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, [onClose]);
  return <Box at={{ t: 0, l: 0, r: 0, b: 0 }} end><Pressable accessibilityLabel="Close" onPress={onClose} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: size.scrim }} />
    <Enter id="sheet" from="sheet" style={{ maxHeight: `${size.sheetShare * 100}%` }}><View accessibilityViewIsModal testID={id} style={{ backgroundColor: look.id === 'stone' ? '#fffdf8' : look.panel, borderTopLeftRadius: space.s28, borderTopRightRadius: space.s28, maxHeight: '100%' }}>
      <ScrollView contentContainerStyle={{ padding: space.s24, paddingTop: space.s16, gap: space.s14 }} keyboardShouldPersistTaps="handled"><Box row between gap={12} style={{ alignItems: 'flex-start' }}><W k="heading" f={1} style={{ paddingTop: space.s10 }}>{title}</W><Round id="close" name="x" label="Close" onPress={onClose} /></Box>{children}</ScrollView></View></Enter></Box>;
}
