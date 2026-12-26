// The small parts of the page. Whatever is chosen moves with the host: it dips and rises with every rep, because it
// reads the same beat the stage draws from. With reduced motion the beat stays at rest and everything is simply placed.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Icon, type IconName } from '../shared/icons';
import { usePreviewTextScale } from '../shared/previewEnvironment';
import { DISPLAY, DISPLAY_CAP, EASY_SCALE, color, motion, size, space, type as TYPE, type TypeRole } from './tokens';

const native = Platform.OS !== 'web';
export type Skin = { ink: string; soft: string; edge: string; action: string; actionPressed: string; chosen: string; cream: string; veil: string };
const PLAIN: Skin = color;
type Kit = { easy: boolean; still: boolean; skin: Skin; /** 0 at the start of a rep, 1 at its far end. */ beat: Animated.Value; small: boolean };
const KitContext = createContext<Kit>({ easy: false, still: true, skin: PLAIN, beat: new Animated.Value(0), small: false });
export function KitProvider({ easy, still, beat, small, children }: { easy: boolean; still: boolean; beat: Animated.Value; small: boolean; children: ReactNode }) {
  const value = useMemo(() => ({ easy, still, beat, small, skin: easy ? color.easy : PLAIN }), [easy, still, beat, small]);
  return <KitContext.Provider value={value}>{children}</KitContext.Provider>;
}
export const useKit = () => useContext(KitContext);

/** How much larger a role is drawn now: the person's own text size (the gallery's, here) times "easier to see". */
export function useGrow(): (role: TypeRole) => number {
  const { easy, small } = useKit(), asked = usePreviewTextScale() ?? 1;
  return (role) => (DISPLAY.includes(role) ? Math.min(asked, DISPLAY_CAP) * (small && role !== 'count' ? 0.9 : 1) : asked) * (easy ? EASY_SCALE : 1);
}
export function useRole(role: TypeRole): TextStyle {
  const grow = useGrow()(role), t = TYPE[role];
  return { ...t, fontSize: t.fontSize * grow, lineHeight: t.lineHeight * grow, letterSpacing: t.letterSpacing * grow };
}
type TProps = { role?: TypeRole; tone?: 'ink' | 'soft' | 'light' | 'action' | 'care'; center?: boolean; heading?: boolean; live?: boolean; style?: StyleProp<TextStyle>; testID?: string; children: ReactNode };
export function T({ role = 'body', tone = 'ink', center, heading, live, style, testID, children }: TProps) {
  const { skin } = useKit(), t = useRole(role), forced = usePreviewTextScale() !== null;
  const tint = tone === 'light' ? color.onAction : tone === 'care' ? color.care : skin[tone];
  return (
    <Text testID={testID} allowFontScaling={!forced} maxFontSizeMultiplier={DISPLAY.includes(role) ? DISPLAY_CAP : undefined} accessibilityRole={heading ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined}
      style={[t, { color: tint }, center && s.center, style]}>{children}</Text>
  );
}

/** A headline whose words step into place one after another, like feet. They are readable from the first frame. */
export function Steps({ text, role = 'title', center, testID }: { text: string; role?: TypeRole; center?: boolean; testID?: string }) {
  const { still, skin } = useKit(), t = useRole(role), forced = usePreviewTextScale() !== null, words = useMemo(() => text.split(' '), [text]);
  const rise = useMemo(() => words.map(() => new Animated.Value(still ? 0 : 1)), [words, still]);
  useEffect(() => {
    if (still) return undefined;
    const run = Animated.stagger(motion.stagger, rise.map((v) => Animated.spring(v, { toValue: 0, ...motion.step, useNativeDriver: native })));
    run.start(); return () => run.stop();
  }, [rise, still]);
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={text} aria-level={1} testID={testID} style={[s.words, center && s.wordsMid]}>
      {words.map((word, i) => (
        <Animated.View key={`${word}${i}`} style={{ transform: [{ translateY: rise[i].interpolate({ inputRange: [0, 1], outputRange: [0, -motion.hop] }) }, { rotate: rise[i].interpolate({ inputRange: [0, 1], outputRange: ['0deg', i % 2 ? '4deg' : '-4deg'] }) }] }}>
          <Text allowFontScaling={!forced} maxFontSizeMultiplier={DISPLAY_CAP} style={[t, { color: skin.ink }]}>{i < words.length - 1 ? `${word}\u00a0` : word}</Text>
        </Animated.View>
      ))}
    </View>
  );
}

/** A spring towards `on`, or the value itself with reduced motion. */
export function useSpring(on: boolean | number, config: { friction: number; tension: number } = motion.pop): Animated.Value {
  const { still } = useKit(), to = Number(on), v = useRef(new Animated.Value(to)).current;
  useEffect(() => {
    if (still) { v.setValue(to); return undefined; }
    const run = Animated.spring(v, { toValue: to, ...config, useNativeDriver: native }); run.start(); return () => run.stop();
  }, [to, still, v, config]);
  return v;
}
/** What a chosen thing does with the host's body: down with the rep, a touch flatter at the bottom, up again. */
function useBob(on: boolean) {
  const { beat, still } = useKit(), v = useSpring(on), press = useRef(new Animated.Value(1)).current;
  const live = on && !still;
  return {
    press: (down: boolean) => { if (!still) Animated.spring(press, { toValue: down ? motion.press : 1, ...motion.pop, useNativeDriver: native }).start(); },
    style: { transform: [{ translateY: live ? beat.interpolate({ inputRange: [0, 1], outputRange: [-motion.bob / 2, motion.bob] }) : 0 }, { scale: press }, { scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }, { scaleY: live ? beat.interpolate({ inputRange: [0, 1], outputRange: [1.03, 1 - motion.squash] }) : 1 }] },
  };
}

type PillProps = { label: string; detail?: string; on: boolean; onPress: () => void; many?: boolean; icon?: IconName; lead?: ReactNode; wide?: boolean; round?: number; testID?: string; say?: string };
/** A choice. It swells into place when picked, and keeps time with the host. */
export function Pill({ label, detail, on, onPress, many, icon, lead, wide, testID, say }: PillProps) {
  const { skin, easy } = useKit(), bob = useBob(on), role = many ? 'checkbox' : 'radio';
  return (
    <Animated.View style={[wide && s.wide, bob.style]}>
      <Pressable testID={testID} accessibilityRole={role} accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={say ?? (detail ? `${label}. ${detail}` : label)} onPress={onPress} onPressIn={() => bob.press(true)} onPressOut={() => bob.press(false)}
        style={[s.pill, { borderColor: on ? skin.chosen : skin.edge, borderWidth: easy ? size.edgeEasy : size.edge, backgroundColor: on ? skin.chosen : skin.veil }]}>
        {lead ?? null}
        {on && many ? <Icon name="check" size={size.iconS} color={color.onChosen} /> : icon ? <Icon name={icon} size={size.iconS} color={on ? color.onChosen : skin.action} /> : null}
        <View style={detail ? s.pillWords : null}>
          <T role="strong" tone={on ? 'light' : 'ink'}>{label}</T>
          {detail ? <T role="small" tone={on ? 'light' : 'soft'}>{detail}</T> : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** The way on. It leans forward with the host, and says why when it cannot go on yet. */
export function Action({ label, onPress, waiting, testID, icon = 'chevron-right' }: { label: string; onPress: () => void; waiting?: boolean; testID?: string; icon?: IconName }) {
  const { skin, easy, beat, still } = useKit(), bob = useBob(false), [down, setDown] = useState(false);
  return (
    <Animated.View style={[s.stretch, bob.style]}>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} aria-disabled={waiting} accessibilityState={{ disabled: waiting }} onPress={onPress}
        onPressIn={() => { setDown(true); bob.press(true); }} onPressOut={() => { setDown(false); bob.press(false); }}
        style={[s.action, waiting ? { backgroundColor: skin.veil, borderColor: easy ? skin.edge : color.path } : { backgroundColor: down ? skin.actionPressed : skin.action, borderColor: color.clear }]}>
        <T role="action" tone={waiting ? 'soft' : 'light'} style={s.shrink}>{label}</T>
        <Animated.View style={[s.arrow, { backgroundColor: waiting ? color.clear : color.sun }, !waiting && !still && { transform: [{ translateX: beat.interpolate({ inputRange: [0, 1], outputRange: [0, space.s6] }) }] }]}>
          <Icon name={icon} size={size.icon} color={waiting ? skin.soft : color.ink} />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

/** A quiet second way: words only, still a full-size target. */
export function Quiet({ label, onPress, icon, mark, testID, tone = 'action' }: { label: string; /** Leads with the filled question mark: it opens an explanation. */ mark?: boolean; onPress: () => void; icon?: IconName; testID?: string; tone?: 'action' | 'care' | 'ink' }) {
  const { skin } = useKit();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.quiet, pressed && { backgroundColor: color.path }]}>
      {mark ? <View style={[s.whyDot, s.whySmall, { backgroundColor: skin.action }]}><T role="small" tone="light">?</T></View> : null}
      {icon ? <Icon name={icon} size={size.iconS} color={tone === 'care' ? color.care : skin[tone]} /> : null}
      <T role="strong" tone={tone} style={s.shrink}>{label}</T>
    </Pressable>
  );
}

/** The small filled question mark that opens a short explanation. */
export function Why({ about, onPress, testID }: { about: string; onPress: () => void; testID?: string }) {
  const { skin } = useKit(), bob = useBob(false), grow = useGrow()('small'), d = size.mark * Math.min(1.4, grow);
  return (
    <Animated.View style={bob.style}>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${about}. Opens a short explanation.`} onPress={onPress} onPressIn={() => bob.press(true)} onPressOut={() => bob.press(false)} style={s.why}>
        <View style={[s.whyDot, { width: d, height: d, backgroundColor: skin.action }]}><T role="small" tone="light">?</T></View>
      </Pressable>
    </Animated.View>
  );
}

/** A round button on the stage or in the bar. */
export function Round({ icon, label, onPress, on, testID }: { icon: IconName; label: string; onPress: () => void; on?: boolean; testID?: string }) {
  const { skin, easy } = useKit(), bob = useBob(false);
  return (
    <Animated.View style={bob.style}>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={on === undefined ? undefined : { selected: on }} aria-pressed={on} onPress={onPress} onPressIn={() => bob.press(true)} onPressOut={() => bob.press(false)}
        style={[s.round, { backgroundColor: on ? skin.chosen : skin.veil, borderColor: easy ? skin.edge : color.clear }]}>
        <Icon name={icon} size={size.icon} color={on ? color.onChosen : skin.ink} />
      </Pressable>
    </Animated.View>
  );
}

const PATH = 'M8 14C20 4 32 4 43 12S66 20 78 11S102 3 114 11S134 18 142 9';
/** Points along PATH, worked out once by halving its curves. */
const NODES: readonly (readonly [number, number])[] = (() => {
  const curves = [[8, 14, 20, 4, 32, 4, 43, 12], [43, 12, 54, 20, 66, 20, 78, 11], [78, 11, 90, 2, 102, 3, 114, 11], [114, 11, 126, 19, 134, 18, 142, 9]], pts: [number, number][] = [];
  for (const [a, b, c, d, e, f, g, h] of curves) for (let i = 0; i < 24; i += 1) { const t = i / 24, u = 1 - t; pts.push([u * u * u * a + 3 * u * u * t * c + 3 * u * t * t * e + t * t * t * g, u * u * u * b + 3 * u * u * t * d + 3 * u * t * t * f + t * t * t * h]); }
  pts.push([142, 9]);
  return Array.from({ length: 9 }, (_, i) => pts[Math.round(i / 8 * (pts.length - 1))]);
})();
/** How far along: a bead that walks a small path, one stone for each question. */
export function Walk({ n, total, label }: { n: number; total: number; label: string }) {
  const { skin, beat, still } = useKit(), at = useSpring(n - 1, motion.step), all = NODES.map((_, i) => i);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${label}`} aria-valuemin={1} aria-valuemax={total} aria-valuenow={n} accessibilityValue={{ min: 1, max: total, now: n }} style={s.walk}>
      <View style={s.path}>
        <Svg width={size.pathW} height={size.pathH} viewBox="0 0 150 22">
          <Path d={PATH} stroke={color.path} strokeWidth={size.ring} strokeLinecap="round" fill="none" />
          {NODES.map(([x, y], i) => <Circle key={x} cx={x} cy={y} r={size.node / 2 + (i < n ? 1 : 0)} fill={i < n ? skin.action : skin.soft} />)}
        </Svg>
        <Animated.View style={[s.bead, { borderColor: skin.action, transform: [{ translateX: at.interpolate({ inputRange: all, outputRange: NODES.map(([x]) => x - size.bead / 2) }) }, { translateY: at.interpolate({ inputRange: all, outputRange: NODES.map(([, y]) => y - size.bead / 2) }) }, { scaleY: still ? 1 : beat.interpolate({ inputRange: [0, 1], outputRange: [1.08, 0.84] }) }] }]} />
      </View>
      <T role="small">{label}</T>
    </View>
  );
}

/** A sheet that comes up from the floor. The host stays in view above it. */
export function Sheet({ title, onClose, onHeight, children, foot, testID }: { title: string; onClose: () => void; onHeight: (h: number) => void; children: ReactNode; foot?: ReactNode; testID?: string }) {
  const { still, skin } = useKit(), up = useRef(new Animated.Value(still ? 0 : 1)).current, close = useRef<View | null>(null);
  useEffect(() => { if (!still) Animated.spring(up, { toValue: 0, ...motion.sheet, useNativeDriver: native }).start(); }, [up, still]);
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const before = document.activeElement as HTMLElement | null; (close.current as unknown as HTMLElement | null)?.focus?.({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); before?.focus?.({ preventScroll: true }); };
    // Once per sheet: the handler only ever closes it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={s.over} accessibilityViewIsModal aria-modal role="dialog" aria-label={title} testID={testID}>
      <Pressable style={s.fill} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" tabIndex={-1} />
      <Animated.View onLayout={(e) => onHeight(e.nativeEvent.layout.height)} style={[s.sheet, { backgroundColor: skin.cream, transform: [{ translateY: up.interpolate({ inputRange: [0, 1], outputRange: [0, 220] }) }] }]}>
        <View style={s.sheetTop}>
          <T role="heading" heading style={s.sheetTitle}>{title}</T>
          <Pressable ref={close} testID="on2-sheet-close" accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[s.round, { backgroundColor: color.mist, borderColor: color.clear }]}><Icon name="x" size={size.icon} color={skin.ink} /></Pressable>
        </View>
        <ScrollView style={s.sheetScroll} contentContainerStyle={s.sheetBody}>{children}</ScrollView>
        {foot ? <View style={s.sheetFoot}>{foot}</View> : null}
      </Animated.View>
    </View>
  );
}

/** Small things in a line that wraps, so words may grow. */
export function Row({ children, gap = space.s8, middle, style }: { children: ReactNode; gap?: number; middle?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.row, { gap }, middle && s.rowMid, style]}>{children}</View>;
}

const s = StyleSheet.create({
  center: { textAlign: 'center' }, words: { flexDirection: 'row', flexWrap: 'wrap', flexShrink: 1 }, wordsMid: { justifyContent: 'center' }, shrink: { flexShrink: 1 }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, stretch: { alignSelf: 'stretch' }, wide: { flexGrow: 1 },
  pill: { minHeight: size.pill, borderRadius: size.pill / 2, paddingHorizontal: space.s16, paddingVertical: space.s10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8 }, pillWords: { flexShrink: 1 },
  action: { minHeight: size.action, borderRadius: size.action / 2, borderWidth: size.edge, paddingLeft: space.s24, paddingRight: space.s8, paddingVertical: space.s6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s12 },
  arrow: { width: size.pathH * 2, height: size.pathH * 2, borderRadius: size.pathH, alignItems: 'center', justifyContent: 'center' },
  quiet: { minHeight: size.tap, borderRadius: size.tap / 2, paddingHorizontal: space.s12, paddingVertical: space.s8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s6 },
  why: { width: size.tap, height: size.tap, alignItems: 'center', justifyContent: 'center' }, whyDot: { borderRadius: size.round, alignItems: 'center', justifyContent: 'center' },
  whySmall: { minWidth: size.mark, minHeight: size.mark },
  round: { width: size.tap, height: size.tap, borderRadius: size.tap / 2, borderWidth: size.edge, alignItems: 'center', justifyContent: 'center' },
  walk: { flexDirection: 'row', alignItems: 'center', gap: space.s10 }, path: { width: size.pathW, height: size.pathH },
  bead: { position: 'absolute', left: 0, top: 0, width: size.bead, height: size.bead, borderRadius: size.bead / 2, backgroundColor: color.sun, borderWidth: size.ring },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' },
  sheet: { maxHeight: '72%', borderTopLeftRadius: size.sheet, borderTopRightRadius: size.sheet, width: '100%', maxWidth: size.column + size.sheet * 2, alignSelf: 'center', boxShadow: `0 -10px 40px ${color.shade}` },
  sheetTop: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: space.s24, paddingRight: space.s14, paddingTop: space.s16 }, sheetTitle: { flex: 1 }, sheetScroll: { flexShrink: 1 },
  sheetBody: { paddingHorizontal: space.s24, paddingTop: space.s6, paddingBottom: space.s24, gap: space.s12 }, sheetFoot: { paddingHorizontal: size.gutter, paddingBottom: space.s16, paddingTop: space.s8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }, rowMid: { justifyContent: 'center' },
});
