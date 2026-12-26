// Shared pieces of "A talk with the coach": the look (standard or easier to see), text, buttons, answers to tap,
// the filled question mark and the panel that slides up from the table.
import { createContext, useContext, useEffect, useId, useMemo, useRef, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon, type IconName } from '../shared/icons';
import { useReduceMotion } from '../shared/motionProvider';
import { usePreviewTextScale } from '../shared/previewEnvironment';
import { CLEAR_SCALE, talkLayout as L, talkMotion as M, talkPalette, talkSpace as sp, talkStroke as stroke, talkType, type Look, type TalkPalette, type TalkTypeRole } from './tokens';

export type TalkEnv = Readonly<{ look: Look; c: TalkPalette; /** Multiplier the design applies itself. */ scale: number; forced: boolean; large: boolean; reduceMotion: boolean }>;
const Env = createContext<TalkEnv | null>(null);

export function TalkProvider({ look, children }: { look: Look; children: ReactNode }) {
  const forced = usePreviewTextScale();
  const { fontScale } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const own = look === 'clear' ? CLEAR_SCALE : 1;
  const value = useMemo<TalkEnv>(() => ({
    look, c: talkPalette[look], scale: own * (forced ?? 1), forced: forced !== null, large: own * (forced ?? fontScale) >= 1.5, reduceMotion,
  }), [look, own, forced, fontScale, reduceMotion]);
  return <Env.Provider value={value}>{children}</Env.Provider>;
}
export function useTalk(): TalkEnv {
  const value = useContext(Env);
  if (!value) throw new Error('useTalk needs TalkProvider');
  return value;
}

/** Points a role takes after the look, the preview size and the role's own cap. */
export function useTypeScale(role: TalkTypeRole): number {
  return Math.min(useTalk().scale, talkType[role].cap);
}

export type TProps = Omit<TextProps, 'role'> & { role?: TalkTypeRole; color?: string; center?: boolean };
export function T({ role = 'body', color, center, style, ...rest }: TProps) {
  const { c, forced } = useTalk();
  const scale = useTypeScale(role);
  const { cap, fontSize, lineHeight, ...spec } = talkType[role];
  return (
    <Text allowFontScaling={!forced} maxFontSizeMultiplier={cap / Math.min(scale, cap)} {...rest}
      style={[spec, { fontSize: fontSize * scale, lineHeight: lineHeight * scale, color: color ?? c.ink }, center && s.center, style]} />
  );
}

const pressIn = { duration: 70 };
function usePress(depth = 0.96) {
  const { reduceMotion } = useTalk();
  const down = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: down.value }] }));
  return {
    style,
    onPressIn: () => { if (!reduceMotion) down.value = withTiming(depth, pressIn); },
    onPressOut: () => { down.value = withSpring(1, M.land); },
  };
}
type WebState = { pressed: boolean; focused?: boolean };

export function Btn({ label, onPress, kind = 'primary', icon, testID, disabled, hint, style }: {
  label: string; onPress: () => void; kind?: 'primary' | 'second' | 'quiet'; icon?: IconName; testID?: string; disabled?: boolean; hint?: string; style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTalk();
  const press = usePress(0.975);
  const fg = kind === 'primary' ? c.onAction : c.action;
  return (
    <Reanimated.View style={[press.style, style]}>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }}
        disabled={disabled} onPress={onPress} onPressIn={press.onPressIn} onPressOut={press.onPressOut}
        style={(state) => [s.btn, kind === 'quiet' && s.btnQuiet,
          kind === 'primary' && { backgroundColor: disabled ? c.soft : state.pressed ? c.actionPressed : c.action },
          kind === 'second' && { backgroundColor: state.pressed ? c.chipPressed : c.chip, borderColor: c.chipLine, borderWidth: s.hair.borderWidth },
          (state as WebState).focused && focusRing(c)]}>
        {icon ? <Icon name={icon} size={sp.xl} color={fg} /> : null}
        <T role={kind === 'quiet' ? 'strong' : 'button'} color={fg} center style={s.shrink}>{label}</T>
      </Pressable>
    </Reanimated.View>
  );
}

/** The ring is for people moving by keyboard; a tap or click never leaves one behind. */
let byKeyboard = false;
export const usingKeyboard = () => byKeyboard;
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('keydown', () => { byKeyboard = true; }, true);
  window.addEventListener('pointerdown', () => { byKeyboard = false; }, true);
}
export function focusRing(c: TalkPalette): ViewStyle {
  if (Platform.OS === 'web' && !byKeyboard) return { outlineStyle: 'none' } as unknown as ViewStyle;
  return Platform.OS === 'web' ? ({ outlineColor: c.focus, outlineWidth: 3, outlineStyle: 'solid', outlineOffset: 2 } as ViewStyle) : {};
}

/** An answer to tap. It arrives with the coach's question, but takes a tap from its first frame. */
export function Answer({ label, onPress, on, tint, index = 0, testID, multi, round, spoken, fill, plain }: {
  label: string; onPress: (origin: View | null) => void; on?: boolean; tint: string; index?: number; testID?: string; multi?: boolean; round?: boolean; spoken?: string; fill?: boolean; /** A quieter choice, such as keeping something private. */ plain?: boolean;
}) {
  const { c, reduceMotion, look } = useTalk();
  const press = usePress(0.98);
  const ref = useRef<View>(null);
  const arrive = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { arrive.value = reduceMotion ? 1 : withDelay(index * M.chipStep, withSpring(1, M.land)); }, [arrive, index, reduceMotion]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - arrive.value) * 10 }],
  }));
  return (
    <Reanimated.View style={[style, s.within, fill && s.fill]}>
      <Reanimated.View style={press.style}>
        <Pressable ref={ref} testID={testID} accessibilityRole={multi ? 'checkbox' : 'button'} accessibilityLabel={spoken ?? label}
          accessibilityState={multi ? { checked: !!on } : { selected: !!on }} aria-checked={multi ? !!on : undefined}
          onPress={() => onPress(ref.current)} onPressIn={press.onPressIn} onPressOut={press.onPressOut}
          style={(state) => [s.answer, round && s.round, {
            backgroundColor: on || state.pressed ? tint : plain ? c.table : c.paper,
            borderColor: on || look === 'clear' ? c.ink : c.chipLine, borderWidth: s.strong.borderWidth,
          }, (state as WebState).focused && focusRing(c)]}>
          {multi && on && !round ? <Icon name="check" size={sp.lg + 2} color={c.ink} /> : null}
          <T role="strong" center style={s.shrink}>{label}</T>
        </Pressable>
      </Reanimated.View>
    </Reanimated.View>
  );
}

export function RoundButton({ icon, label, onPress, testID, text }: { icon?: IconName; text?: string; label: string; onPress: () => void; testID?: string }) {
  const { c } = useTalk();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={(state) => [s.roundButton, { backgroundColor: state.pressed ? c.chipPressed : c.paper }, (state as WebState).focused && focusRing(c)]}>
      {icon ? <Icon name={icon} size={sp.xl + 2} color={c.ink} /> : <T role="strong" allowFontScaling={false} style={s.fixedAa}>{text}</T>}
    </Pressable>
  );
}

/** The small filled question mark. Its circle is modest; its touch area is full size. */
export function AskWhy({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const { c } = useTalk();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={(state) => [s.why, (state as WebState).focused && focusRing(c)]}>
      {({ pressed }) => (
        <View style={[s.whyDot, { backgroundColor: pressed ? c.actionPressed : c.help }]}>
          <T role="smallStrong" color={c.onHelp} allowFontScaling={false} style={s.whyMark}>?</T>
        </View>
      )}
    </Pressable>
  );
}

/** A panel that rises from the table, inside the app's own frame. Escape or the shaded area closes it. */
export function Panel({ title, onClose, children, actions, testID }: { title: string; onClose: () => void; children: ReactNode; actions?: ReactNode; testID?: string }) {
  const { c, reduceMotion } = useTalk();
  const rise = useSharedValue(0);
  const close = useRef(onClose);
  close.current = onClose;
  const first = useRef<View>(null);
  const sheetRef = useRef<View>(null);
  useEffect(() => {
    rise.value = reduceMotion ? withTiming(1, { duration: M.calm }) : withSpring(1, M.camera);
    if (Platform.OS !== 'web') return undefined;
    const previous = document.activeElement as HTMLElement | null;
    (first.current as unknown as HTMLElement | null)?.focus?.();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { close.current(); return; }
      if (e.key !== 'Tab') return;
      // Tab goes round inside the panel, never to the page behind it.
      const stops = [...((sheetRef.current as unknown as HTMLElement | null)?.querySelectorAll<HTMLElement>('button, a[href], input, [tabindex="0"]') ?? [])];
      const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
      const inside = stops.includes(document.activeElement as HTMLElement);
      if (stops.length && (!inside || document.activeElement === edge)) { e.preventDefault(); (e.shiftKey ? stops[stops.length - 1] : stops[0]).focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); previous?.focus?.(); };
  }, [rise, reduceMotion]);
  const shade = useAnimatedStyle(() => ({ opacity: Math.min(1, rise.value) }));
  const sheet = useAnimatedStyle(() => ({ opacity: reduceMotion ? rise.value : 1, transform: [{ translateY: reduceMotion ? 0 : (1 - rise.value) * 420 }] }));
  return (
    <View ref={sheetRef} style={s.cover} accessibilityViewIsModal aria-modal role="dialog" aria-label={title} testID={testID}>
      <Reanimated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }, shade]}>
        <Pressable style={s.fill} onPress={onClose} accessible={false} tabIndex={-1} aria-hidden testID={testID ? `${testID}-shade` : undefined} />
      </Reanimated.View>
      <Reanimated.View style={[s.sheet, { backgroundColor: c.table }, sheet]}>
        <View style={s.sheetHead}>
          <T role="title" accessibilityRole="header" style={s.fill}>{title}</T>
          <Pressable ref={first} testID={testID ? `${testID}-close` : undefined} accessibilityRole="button" accessibilityLabel="Close" onPress={onClose}
            style={(state) => [s.roundButton, { backgroundColor: state.pressed ? c.chipPressed : c.tableDeep }, (state as WebState).focused && focusRing(c)]}>
            <Icon name="x" size={sp.xl + 2} color={c.ink} />
          </Pressable>
        </View>
        <ScrollView style={s.sheetScroll} contentContainerStyle={s.sheetBody}>{children}</ScrollView>
        {actions ? <View style={s.sheetActions}>{actions}</View> : null}
      </Reanimated.View>
    </View>
  );
}

/** What scrolls under a bottom bar melts into the table instead of being cut off by it. */
export function Fade() {
  const { c } = useTalk();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={s.fade} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={L.full} height={L.fade} preserveAspectRatio="none">
        <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.table} stopOpacity="0" /><Stop offset="1" stopColor={c.table} stopOpacity="1" /></LinearGradient></Defs>
        <Rect width={L.full} height={L.fade} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

export const s = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, top: -L.fade, height: L.fade, pointerEvents: 'none' },
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  within: { maxWidth: L.full },
  center: { textAlign: 'center' },
  hair: { borderWidth: stroke.hair },
  strong: { borderWidth: stroke.strong },
  btn: { minHeight: L.buttonHeight, borderRadius: L.radius.button, paddingHorizontal: sp.xxl, paddingVertical: sp.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.sm },
  btnQuiet: { minHeight: L.target, paddingVertical: sp.sm, paddingHorizontal: sp.lg },
  answer: { minHeight: L.chipHeight, borderRadius: L.radius.chip, paddingHorizontal: sp.lg + 2, paddingVertical: sp.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: sp.sm },
  round: { paddingHorizontal: 0 },
  roundButton: { width: L.target, height: L.target, borderRadius: L.target / 2, alignItems: 'center', justifyContent: 'center' },
  fixedAa: { fontSize: talkType.strong.fontSize, lineHeight: talkType.strong.lineHeight },
  why: { width: L.target, height: L.target, alignItems: 'center', justifyContent: 'center', borderRadius: L.target / 2 },
  whyDot: { width: L.helpDot, height: L.helpDot, borderRadius: L.helpDot / 2, alignItems: 'center', justifyContent: 'center' },
  whyMark: { fontSize: talkType.strong.fontSize, lineHeight: L.helpDot },
  cover: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  sheet: { maxHeight: L.sheetMax, borderTopLeftRadius: L.radius.sheet, borderTopRightRadius: L.radius.sheet, paddingTop: sp.lg, paddingBottom: sp.xl },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: sp.md, paddingHorizontal: L.gutter },
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetBody: { paddingHorizontal: L.gutter, paddingVertical: sp.md, gap: sp.md },
  sheetActions: { paddingHorizontal: L.gutter, paddingTop: sp.sm, gap: sp.sm },
});
