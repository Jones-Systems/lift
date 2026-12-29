// The controls every version shares: text, buttons, small motion, and the frame of the phone app around Today and Progress.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import type { Look } from './model';
import { faces, shape, skinFor, textScale, type FaceId, type Skin, type StyleId } from './skin';
import { fades, gaps, radii, sizes } from './tokens';

export type Kit = {
  style: StyleId; skin: Skin; /** Text scale. */ scale: number; /** Side by side becomes one under the other. */ roomy: boolean;
  width: number; height: number; short: boolean; calm: boolean; empty: boolean; /** Draws the person beside today’s workout. Only where that does a job. */ person: boolean; gutter: number; radius: number; gap: number; look: Look;
};
const KitContext = createContext<Kit | null>(null);
export function useKit(): Kit { const kit = useContext(KitContext); if (!kit) throw new Error('This piece needs its kit'); return kit; }

/** Lets the arrangement on screen set the background and text size of everything around it. */
export const LookContext = createContext<(look: Look) => void>(() => undefined);
/** Other sample moments of the version on screen, and how to open one. */
export const MomentContext = createContext<{ now: string; moments: readonly (readonly [string, string])[]; open: (state: string) => void }>({ now: 'start', moments: [], open: () => undefined });

const WEB = Platform.OS === 'web';
function useCalm(): boolean {
  const [calm, setCalm] = useState(() => WEB && typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => { if (!WEB || typeof matchMedia === 'undefined') return undefined; const m = matchMedia('(prefers-reduced-motion: reduce)'), on = () => setCalm(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, []);
  return calm;
}
const MOST = 440;
export function KitProvider({ style, look, empty = false, person = true, width, children }: { style: StyleId; look: Look; empty?: boolean; person?: boolean; width?: number; children: ReactNode }) {
  const win = useWindowDimensions(), calm = useCalm(), w = width ?? Math.min(win.width || 402, MOST), h = win.height || 874, { tone, text } = look;
  const kit = useMemo<Kit>(() => ({ style, skin: skinFor(style, tone), scale: textScale[text], roomy: textScale[text] >= 1.4, width: w, height: h, short: h < 760, calm, empty, person, gutter: shape[style].gutter, radius: shape[style].radius, gap: shape[style].gap, look: { tone, text } }), [style, tone, text, w, h, calm, empty, person]);
  return <KitContext.Provider value={kit}>{children}</KitContext.Provider>;
}

/* ---------------- text ---------------- */

type Color = keyof Skin;
export type TProps = Omit<TextProps, 'style'> & { k?: FaceId; /** Size in points before the reader's own text size. */ s?: number; c?: Color; center?: boolean; /** Grows no further than this. */ most?: number; style?: StyleProp<TextStyle> };
export function T({ k = 'text', s = 17, c = 'ink', center, most = 9, style, ...rest }: TProps) {
  const kit = useKit(), size = Math.round(Math.max(16, s) * Math.min(kit.scale, most) * 10) / 10, big = k === 'title' || k === 'num';
  return <Text {...rest} style={[{ fontFamily: faces[kit.style][k], fontSize: size, lineHeight: Math.round(size * (big ? 1.14 : 1.36)), color: kit.skin[c], letterSpacing: big ? shape[kit.style].tight : 0 }, center && st.center, style]} />;
}

/* ---------------- buttons ---------------- */

/** The main button is the app's own: a pill that sinks into its lip. Refined and clinical keep the pill and lose the lip. */
export function Btn({ label, onPress, quiet, icon, small, style, testID, disabled, hint }: { label: string; onPress: () => void; quiet?: boolean; icon?: IconName; small?: boolean; style?: StyleProp<ViewStyle>; testID?: string; disabled?: boolean; hint?: string }) {
  const { skin, style: look, scale } = useKit(), lip = look === 'standard' ? 4 : 0, face = quiet ? skin.tint : skin.accent, ink: Color = quiet ? 'ink' : 'onAccent', radius = shape[look].button;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={style}>
      {({ pressed }) => (
        <View style={{ backgroundColor: quiet ? skin.tint2 : skin.accentLip, borderRadius: radius, opacity: disabled ? 0.45 : 1 }}>
          <View style={[st.face, { minHeight: (small ? 46 : 54) - (lip ? 0 : -2), borderRadius: radius, backgroundColor: face, marginBottom: pressed ? 0 : lip, marginTop: pressed ? lip : 0, opacity: pressed && !lip ? 0.86 : 1, paddingVertical: scale > 1.1 ? 10 : 6 }]}>
            {icon ? <Icon name={icon} size={20} color={skin[ink]} /> : null}
            <T k="strong" s={small ? 16 : 18} c={ink} center style={st.shrink}>{label}</T>
          </View>
        </View>
      )}
    </Pressable>
  );
}
export function Link({ label, onPress, icon, after, c = 'accent', style, testID, spoken }: { label: string; onPress: () => void; icon?: IconName; after?: IconName; c?: Color; style?: StyleProp<ViewStyle>; testID?: string; spoken?: string }) {
  const { skin } = useKit();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={spoken ?? label} onPress={onPress} hitSlop={4} style={({ pressed }) => [st.link, pressed && st.pressed, style]}>
      {icon ? <Icon name={icon} size={19} color={skin[c]} /> : null}
      <T k="strong" s={17} c={c} style={st.shrink}>{label}</T>
      {after ? <Icon name={after} size={18} color={skin[c]} /> : null}
    </Pressable>
  );
}
export function Round({ icon, label, onPress, disabled, plain, pale, on, size = 46, testID }: { /** White, for the calm tone. */ pale?: boolean; icon: IconName; label: string; onPress: () => void; disabled?: boolean; plain?: boolean; on?: boolean; size?: number; testID?: string }) {
  const { skin } = useKit();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [st.round, { width: size, height: size, borderRadius: size / 2, backgroundColor: on ? skin.accent : plain ? 'transparent' : pale ? skin.panel : skin.tint }, disabled && st.off, pressed && st.pressed]}>
      <Icon name={icon} size={21} color={on ? skin.onAccent : skin.ink} />
    </Pressable>
  );
}
export function Chip({ label, on, onPress, icon, testID, radio, spoken, pale, style }: { /** White, for the calm tone. */ pale?: boolean; label: string; on?: boolean; onPress: () => void; icon?: IconName; testID?: string; radio?: boolean; spoken?: string; style?: StyleProp<ViewStyle> }) {
  const { skin, style: look } = useKit();
  return (
    <Pressable testID={testID} accessibilityRole={radio ? 'radio' : 'button'} accessibilityLabel={spoken ?? label} accessibilityState={radio ? { checked: !!on } : { selected: !!on }} onPress={onPress}
      style={({ pressed }) => [st.chip, { backgroundColor: on ? skin.accent : pale ? skin.panel : skin.tint, borderRadius: look === 'clinical' ? 14 : 24 }, pressed && st.pressed, style]}>
      {icon ? <Icon name={icon} size={19} color={on ? skin.onAccent : skin.ink} /> : null}
      <T k="strong" s={16} c={on ? 'onAccent' : 'ink'} center style={st.shrink}>{label}</T>
    </Pressable>
  );
}
/** Says what just changed, with the way back beside it. */
export function Changed({ text, onUndo, undo = 'Undo', onClose, style }: { text: string; onUndo?: () => void; undo?: string; onClose?: () => void; style?: StyleProp<ViewStyle> }) {
  const { skin, roomy } = useKit();
  return (
    <Rise style={[st.changed, { backgroundColor: skin.mark }, style]}>
      <View accessibilityLiveRegion="polite" style={roomy ? st.whole : st.fill}><T s={16}>{text}</T></View>
      {onUndo ? <Link label={undo} icon="undo-2" onPress={onUndo} c="ink" style={st.undo} spoken={`${undo}: ${text}`} /> : null}
      {onClose ? <Round icon="x" label="Close this note" plain size={44} onPress={onClose} /> : null}
    </Rise>
  );
}

/* ---------------- motion: explains a change, then stops ---------------- */

type Animatable = { offsetLeft: number; offsetTop: number; animate: (frames: object[], options: object) => unknown };
/** Slides from where it was to where it is now. */
export function Slide({ children, style, id }: { children: ReactNode; style?: StyleProp<ViewStyle>; id?: string }) {
  const ref = useRef<View>(null), last = useRef<{ x: number; y: number } | null>(null), { calm } = useKit();
  useLayoutEffect(() => {
    if (!WEB) return; const node = ref.current as unknown as Animatable | null; if (!node?.animate) return;
    const now = { x: node.offsetLeft, y: node.offsetTop }, was = last.current; last.current = now;
    if (!was || calm || (Math.abs(was.x - now.x) < 2 && Math.abs(was.y - now.y) < 2)) return;
    node.animate([{ transform: `translate(${was.x - now.x}px,${was.y - now.y}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.22,.8,.24,1)' });
  });
  return <View ref={ref} nativeID={id} style={style}>{children}</View>;
}
/** Comes in once. */
export function Rise({ children, style, from = 10, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; from?: number; testID?: string }) {
  const ref = useRef<View>(null), { calm } = useKit(), still = useRef(calm);
  useLayoutEffect(() => { const node = ref.current as unknown as Animatable | null; if (WEB && node?.animate) node.animate([{ opacity: 0, transform: still.current ? 'none' : `translateY(${from}px)` }, { opacity: 1, transform: 'none' }], { duration: still.current ? 120 : 260, easing: 'cubic-bezier(.22,.8,.24,1)' }); }, [from]);
  return <View ref={ref} testID={testID} style={style}>{children}</View>;
}
/** Brings a changed piece to where the person can see it. */
export function reveal(id: string, wait = 60, block: 'center' | 'end' | 'nearest' = 'center') {
  if (!WEB) return;
  setTimeout(() => { const node = document.getElementById(id); if (!node) return; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; /* Taller than the room there is: begin at its top, so its name shows. */ let room: HTMLElement | null = node.parentElement; while (room && !/auto|scroll/.test(getComputedStyle(room).overflowY)) room = room.parentElement; node.scrollIntoView({ block: block !== 'end' && room && node.offsetHeight > room.clientHeight ? 'start' : block, behavior: calm ? 'auto' : 'smooth' }); }, wait);
}

/** The same, once, for a page that opens part way through. */
export function useReveal(id: string | null, block: 'center' | 'nearest' = 'center') { const first = useRef({ id, block }); useEffect(() => { if (first.current.id) reveal(first.current.id, 300, first.current.block); }, []); }

/* ---------------- layers ---------------- */

/** A panel that stands under the live screen rather than over it, so the change stays in view. */
export function Panel({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { skin, gutter, height } = useKit();
  return <Rise from={24} testID={testID} style={[st.panel, { backgroundColor: skin.panel, boxShadow: skin.shadow, maxHeight: height * 0.56 }, style]}><ScrollView style={st.grow} contentContainerStyle={[st.panelIn, { paddingHorizontal: gutter }]} keyboardShouldPersistTaps="handled">{children}</ScrollView></Rise>;
}
/** Choices in one line that goes sideways, so they never push the page out of view. */
export function Aside({ children }: { children: ReactNode }) {
  const { gutter } = useKit();
  return <ScrollView {...({ dataSet: { side: '1' } } as object)} horizontal showsHorizontalScrollIndicator={false} style={[st.grow, { marginHorizontal: -gutter }]} contentContainerStyle={{ gap: gaps.s8, paddingHorizontal: gutter }}>{children}</ScrollView>;
}
export const Row = ({ children, style, gap = 10, wrap }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number; wrap?: boolean }) => <View style={[st.row, /* Words you can press are tall already, so wrapped lines of them need no more room. */ { columnGap: gap, rowGap: wrap && gap > 14 ? 0 : gap }, wrap && st.wrap, style]}>{children}</View>;
/** Two choices side by side, or one under the other when the words are large. */
export function Pair({ children, style }: { children: ReactNode[]; style?: StyleProp<ViewStyle> }) {
  const { roomy } = useKit(); return <View style={[roomy ? st.stack : st.row, st.pair, style]}>{children.map((child, i) => <View key={i} style={roomy ? null : st.fill}>{child}</View>)}</View>;
}

export const st = StyleSheet.create({
  center: { textAlign: 'center' }, shrink: { flexShrink: 1 }, fill: { flex: 1, minWidth: 0 }, whole: { width: '100%' }, grow: { flexGrow: 0 },
  face: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: gaps.s8, paddingHorizontal: gaps.s12 },
  link: { minHeight: sizes.s46, minWidth: sizes.s46, flexDirection: 'row', alignItems: 'center', gap: gaps.s8, alignSelf: 'flex-start' }, pressed: { opacity: fades.p60 }, off: { opacity: fades.p35 },
  round: { alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: sizes.s46, minWidth: sizes.s46, paddingHorizontal: gaps.s16, paddingVertical: gaps.s8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: gaps.s7 },
  changed: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', borderRadius: radii.s18, paddingLeft: gaps.s14, paddingRight: gaps.s12, columnGap: gaps.s10, paddingVertical: gaps.s2 }, undo: { alignSelf: 'center' },
  panel: { borderTopLeftRadius: radii.s28, borderTopRightRadius: radii.s28, zIndex: 3 }, panelIn: { paddingTop: gaps.s18, paddingBottom: gaps.s14, gap: gaps.s12 },
  row: { flexDirection: 'row', alignItems: 'center' }, wrap: { flexWrap: 'wrap' }, stack: { flexDirection: 'column' }, pair: { gap: gaps.s10, alignItems: 'stretch' },
});
